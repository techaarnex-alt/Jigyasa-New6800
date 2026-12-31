import { browserDatabase, withWorkspaceLock } from './database.js';
import { browserRandomBytes as randomBytes, passwordCredentials, verifyPassword, validPassword } from './passwords.js';
import { createSalesService } from '../erp-core/sales-commission.js';
import { createAmountEditService } from '../erp-core/amount-edit.js';
import { createCancellationService } from '../erp-core/cancellation.js';
import { createPaymentService } from '../erp-core/payments.js';
import { createAdminCenterService } from '../erp-core/admin-center.js';
import registration from '../erp-core/registration.js';
import inventory from '../erp-core/plot-inventory.js';
import credentials from '../erp-core/partner-credentials.js';
import motivations from '../erp-core/motivations.js';
import partnerPortal from '../erp-core/partner-portal.js';
import { operations, operationsPrefix, validateOperation, isOperationLink } from '../staff-operations/operations-schema.js';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const text = (value, max = 140) => String(value ?? '').trim().slice(0,max);
const timestamp = () => new Date().toISOString();
const validUsername = value => /^[a-z0-9._-]{3,80}$/i.test(value);
const isAdmin = user => /admin/i.test(user?.role || '');
const employeeModules = new Set(['buyers','customer-management','project-status','attendance','attendance-request']);
const accountModules = new Set(['expenses','report','registration','daybook','registry','plot-management','land-management','franchise-partner-accounts','franchise-partners']);
const franchiseModules = new Set(['franchise-buyers','franchise-booking','project-status','franchise-pendency','franchise-dues','franchise-sale-report','franchise-plot-hold']);
const partnerModules = new Set(['franchise-buyers','project-status','franchise-pendency','franchise-dues','franchise-sale-report']);
const supportedModules = new Set(['buyers','project-status','registration','promoter','daybook','investor','registry','hr','attendance','follow-up','calls','kisan','expenses','report','admin','accounts','notes','partner-management','finance-management','plot-management','land-management','driver-management','vehicle-management','crm','visitor-management','customer-management','task-management','project-report','pending-balance-report','franchise-buyers','franchise-booking','franchise-pendency','franchise-dues','franchise-sale-report','franchise-plot-hold','franchise-partners','franchise-partner-accounts','franchise-partner-transactions',...Object.keys(operations)]);
const canAccessModule = (user, module) => user.role === 'Sales Agent' ? false : isAdmin(user) || (/account/i.test(user.role) ? accountModules : /partner/i.test(user.role) ? partnerModules : /franchise/i.test(user.role) ? franchiseModules : employeeModules).has(module);
const canModifyModule = (user,module) => canAccessModule(user,module) && !(/franchise|partner/i.test(user.role) && ['project-status','franchise-sale-report'].includes(module)) && !(/account/i.test(user.role) && module === 'franchise-partners');
const canAccessRecord = (user,record) => canAccessModule(user,record.module) && (isAdmin(user) || (!['attendance-request','customer-management'].includes(record.module) && (!/franchise|partner/i.test(user.role) || record.module === 'project-status')) || record.owner === user.username);
const canModifyRecord = (user,record) => record.module !== 'buyers' && canModifyModule(user,record.module) && canAccessRecord(user,record) && (isAdmin(user) || record.module !== 'attendance-request' || record.status === 'Pending');

function emptyDatabase() {
  return { version:1, users:[], records:[], activity:[], localSessions:{}, paymentProofs:{} };
}
function recordFrom(input, existing, session) {
  return { ...existing, id:existing?.id || randomBytes(5).toString('hex').toUpperCase(), module:text(input.module,50), title:text(input.title), contact:text(input.contact,160), reference:text(input.reference,160), amount:text(input.amount,80), status:text(input.status,80) || 'Open', notes:text(input.notes,4000), owner:existing?.owner || (isAdmin(session) ? text(input.owner,80) : session.username), kept:Boolean(input.kept), locked:Boolean(existing?.locked || input.locked || input.module === 'notes'), createdAt:existing?.createdAt || timestamp(), updatedAt:timestamp(), ...(input.charges !== undefined ? { charges:text(input.charges,80) } : {}) };
}
function log(db, user, action, record) {
  db.activity.unshift({ id:crypto.randomUUID(),action,module:record.module,title:record.title,reference:record.reference,status:record.status,by:user.name,at:timestamp() });
  db.activity = db.activity.slice(0,1000);
}
function put(db, record) {
  const index = db.records.findIndex(r => r.id === record.id);
  if (index < 0) db.records.unshift(record); else db.records[index] = record;
}
function bookingOf(record) {
  try { return record?.notes?.startsWith('REGISTRATION_FORM:') ? JSON.parse(record.notes.slice('REGISTRATION_FORM:'.length)) : {}; } catch { return {}; }
}
function assignCustomer(db, record, previous) {
  const b = bookingOf(record);
  const identity = item => JSON.stringify([String(item.mobile || '').replace(/\D/g,'').slice(-10),text(item.name).toLowerCase()]);
  const others = db.records.filter(r => r.module === 'registration' && r.id !== record.id).map(bookingOf);
  let id = bookingOf(previous).customerId || others.find(p => p.customerId && identity(p) === identity(b))?.customerId;
  if (!id) {
    const next = Math.max(db.nextCustomer || 1, ...others.map(p => Number(/^JIC-(\d+)$/.exec(p.customerId)?.[1] || 0) + 1));
    id = 'JIC-' + String(next).padStart(4,'0'); db.nextCustomer = next + 1;
  }
  record.notes = 'REGISTRATION_FORM:' + JSON.stringify({ ...b,customerId:id });
}
function validateBackup(backup) {
  if (backup?.format !== 'jigyasa-browser-backup' || backup.version !== 1 || !Array.isArray(backup.database?.users) || !Array.isArray(backup.database?.records) || !Array.isArray(backup.database?.activity)) fail('Choose a Jigyasa browser backup exported by this software.');
  const db = backup.database;
  if (!db.users.some(isAdmin) || db.users.some(u => !validUsername(u.username) || u.passwordAlgorithm !== 'PBKDF2-SHA-256' || !/^[a-f0-9]{64}$/.test(u.passwordHash || '') || !/^[a-f0-9]{32}$/.test(u.salt || '') || !Number.isInteger(u.passwordIterations) || u.passwordIterations < 100000 || u.passwordIterations > 1000000)) fail('The backup has invalid login accounts.');
  if (new Set(db.users.map(u => u.username.toLowerCase())).size !== db.users.length || db.records.some(r => !r || typeof r.id !== 'string' || typeof r.module !== 'string' || typeof r.title !== 'string')) fail('The backup contains invalid or duplicate records.');
  if (db.salesCommission && !['agents','assignments','payments','audit'].every(key => Array.isArray(db.salesCommission[key]))) fail('The backup has invalid partner records.');
  return { ...db,version:1,localSessions:{},paymentProofs:db.paymentProofs || {} };
}

export function createLocalErp({ storage = browserDatabase, lock = withWorkspaceLock } = {}) {
  let queue = Promise.resolve();
  async function execute(url, options) {
    try {
      const parsedUrl = new URL(url,'https://jigyasa.local');
      const path = parsedUrl.pathname, method = (options.method || 'GET').toUpperCase();
      let input = {};
      if (options.body) {
        if (typeof options.body !== 'string') fail('Expected a JSON request.');
        if (options.body.length > (path === '/api/storage/import' ? 100000000 : 3000000)) fail('The submitted file is too large.',413);
        try { input = JSON.parse(options.body); } catch { fail('Invalid JSON request.'); }
        if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Invalid request.');
      }
      let db = await storage.load();
      if (!db) db = emptyDatabase();
      const expectedRevision = db.storageRevision || 0;
      if (db.version !== 1 || !Array.isArray(db.users) || !Array.isArray(db.records)) fail('The saved workspace format is not supported. Export or restore a compatible backup; existing data was not replaced.',409);
      db.localSessions ||= {}; db.paymentProofs ||= {}; db.activity ||= [];
      let dirty = false, result;
      const headers = new Headers(options.headers || {});
      const token = headers.get('Authorization')?.replace(/^Bearer\s+/i,'') || '';
      const send = (_,status,body) => { result = { status,body }; return result; };
      const revoke = (username, except = '') => { for (const [id,s] of Object.entries(db.localSessions)) if (s.username === username && id !== except) delete db.localSessions[id]; dirty = true; };
      const publicUser = user => ({ name:user.name,username:user.username,role:user.role,...(user.role === 'Sales Agent' ? { mustChangePassword:Boolean(user.salesMustChange), permissions:db.salesCommission?.agents.find(a => a.username === user.username)?.permissions } : {}) });
      const signIn = user => {
        const id = randomBytes(32).toString('hex');
        db.localSessions[id] = { username:user.username,expiresAt:Date.now() + 8*60*60*1000 };
        for (const [key,s] of Object.entries(db.localSessions)) if (s.expiresAt <= Date.now()) delete db.localSessions[key];
        dirty = true; return { token:id,user:publicUser(user) };
      };
      const makeUser = async values => ({ username:values.username,name:values.name,role:values.role,employeeRecordId:values.employeeRecordId || '',createdAt:timestamp(),...await passwordCredentials(values.password) });

      if (path === '/api/setup-status' && method === 'GET') send(null,200,{ setupRequired:db.users.length === 0,storage:'local' });
      else if (path === '/api/setup' && method === 'POST') {
        if (db.users.length) fail('Setup is complete. Sign in with an existing account.',409);
        const username = text(input.username,80).toLowerCase(), name = text(input.name);
        if (!validUsername(username) || !name || !validPassword(input.password)) fail('Enter a name, valid login ID, and an 8–128 character password with uppercase, lowercase and a number.');
        const user = await makeUser({ username,name,password:input.password,role:'Administrator' });
        db.users.push(user); send(null,201,signIn(user));
      } else if (path === '/api/login' && method === 'POST') {
        const user = db.users.find(u => u.username.toLowerCase() === text(input.username,80).toLowerCase());
        if (!await verifyPassword(input.password,user)) fail('Incorrect login ID or password.',401);
        const requested = text(input.accessType,40).toLowerCase();
        if (requested && requested !== user.role.toLowerCase() && !(requested === 'partner' && user.role === 'Sales Agent') && !(requested === 'admin' && isAdmin(user))) fail('Incorrect access type.',401);
        if (user.role === 'Sales Agent' && !db.salesCommission?.agents.find(a => a.username === user.username)?.active) fail('This partner account is inactive.',403);
        user.lastLogin = timestamp(); send(null,200,signIn(user));
      } else {
        const savedSession = Object.hasOwn(db.localSessions,token) ? db.localSessions[token] : null;
        const user = savedSession && db.users.find(u => u.username === savedSession.username);
        if (!user || savedSession.expiresAt <= Date.now()) fail('Your session expired. Please sign in again.',401);
        if (user.role === 'Sales Agent' && !db.salesCommission?.agents.find(a => a.username === user.username)?.active) fail('This partner account is inactive.',403);
        const session = Object.assign(savedSession, { username:user.username,name:user.name,role:user.role });
        if (Array.isArray(session.amountEditGrants)) session.amountEditGrants = new Map(session.amountEditGrants);
        const request = { url,method,headers:{ 'x-amount-edit-token':headers.get('X-Amount-Edit-Token') } };
        const verifiedEdit = ['/api/amount-edit/unlock','/api/admin-center/unlock'].includes(path) && await verifyPassword(input.password,user);
        const checkEditPassword = () => verifiedEdit ? null : { status:403,error:'Enter the password for your currently signed-in account.' };
        const amountEdit = createAmountEditService({ randomBytes,checkEditPassword });
        let preparedPassword;
        if (method === 'POST' && ['create-agent','reset-agent'].includes(input.action) && isAdmin(user)) {
          if (input.action === 'create-agent') preparedPassword = credentials.partnerCredentials(input.name,input.mobile).password;
          else { input.password ||= 'Sa9!' + randomBytes(18).toString('base64url'); preparedPassword = input.password; }
        } else if (path === '/api/admin-center/user' && input.password && isAdmin(user)) preparedPassword = input.password;
        const preparedHash = preparedPassword !== undefined ? await passwordCredentials(preparedPassword) : null;
        const createUser = values => {
          if (!preparedHash || values.password !== preparedPassword) fail('The account password could not be prepared.');
          return { username:values.username,name:values.name,role:values.role,createdAt:timestamp(),...preparedHash };
        };
        const sales = createSalesService({ randomUUID:() => crypto.randomUUID(),randomBytes,routeRegistrationCommission:registration.routeRegistrationCommission,vault:{ seal:() => null,open:() => null },...amountEdit,motivation:motivations.motivation,partnerCredentials:credentials.partnerCredentials,partnerPortal });
        const cancellation = createCancellationService({ randomBytes });
        const payments = createPaymentService(cancellation);
        const services = { isAdmin,send,readDatabase:async () => db,writeDatabase:async () => { dirty = true; },readBody:async () => input,serializeDatabaseMutation:action => action(),createUser,validUsername,validPassword,revoke,signOut:revoke,canModifyRecord,photoExists:id => Object.hasOwn(db.paymentProofs,id) };
        const scopeFor = record => 'record:' + record.id;
        async function checkAmount(previous,next) {
          if (await amountEdit.amountChanged(previous,next)) {
            if (!amountEdit.hasAmountGrant(session,scopeFor(next),headers.get('X-Amount-Edit-Token'))) fail(amountEdit.lockedMessage,423);
            amountEdit.consumeAmountGrant(session,scopeFor(next));
          }
        }
        function requireAdmin() { if (!isAdmin(user)) fail('Administrator access required.',403); }
        function requireModule(module) { if (!canModifyModule(user,module)) fail('You cannot change this module.',403); }
        function existingRecord(id) { const record = db.records.find(r => r.id === id); if (!record) fail('Record not found.',404); return record; }

        if (path === '/api/changes' && method === 'GET') send(null,200,{ version:String(expectedRevision) });
        else if (path === '/api/logout' && method === 'POST') { delete db.localSessions[token]; dirty = true; send(null,200,{ ok:true }); }
        else if (path === '/api/records' && method === 'GET') send(null,200,{ records:db.records.filter(r => canAccessRecord(user,r)),activity:isAdmin(user) ? db.activity.slice(0,100) : [],...(isAdmin(user) ? { bookingRequests:partnerPortal.pendingBookings(db) } : {}),user:publicUser(user) });
        else if (path === '/api/sales-commission') {
          if (input.action === 'reveal-password') fail('Passwords are stored as hashes in browser mode. Reset the password to issue new temporary credentials.',409);
          await sales.handleSales(request,{},session,services);
        } else if (user.role === 'Sales Agent' && path !== '/api/password') fail('This action is outside your partner workspace.',403);
        else if (path === '/api/password' && method === 'POST') {
          if (!validPassword(input.newPassword) || input.newPassword === input.currentPassword) fail('Choose a different 8–128 character password with uppercase, lowercase and a number.');
          if (!await verifyPassword(input.currentPassword,user)) fail('Your current password is incorrect.');
          Object.assign(user,await passwordCredentials(input.newPassword),{ salesMustChange:false });
          const agent = db.salesCommission?.agents.find(a => a.username === user.username); if (agent) agent.secret = null;
          revoke(user.username,token); dirty = true; send(null,200,{ ok:true });
        } else if (path === '/api/amount-edit/unlock' && method === 'POST') {
          if (input.kind === 'sales-assignment') { requireAdmin(); if (!db.salesCommission?.assignments.some(a => a.id === input.id)) fail('Assignment not found.',404); }
          else if (!canModifyRecord(user,existingRecord(input.id))) fail('You cannot edit this record.',403);
          const grant = amountEdit.issueAmountGrant(session,(input.kind === 'sales-assignment' ? 'sale:' : 'record:') + input.id,input.password);
          if (grant.error) fail(grant.error,grant.status);
          dirty = true; send(null,200,grant);
        } else if (path === '/api/registration-associates' && method === 'GET') { requireModule('registration'); send(null,200,sales.registrationSalesOptions(db,parsedUrl.searchParams.get('booking'))); }
        else if (path === '/api/users' && method === 'GET') { requireAdmin(); send(null,200,{ users:db.users.map(({ username,name,role,employeeRecordId,createdAt }) => ({ username,name,role,employeeRecordId,createdAt })) }); }
        else if (['/api/users','/api/employee-users','/api/admin-center/create-user'].includes(path) && method === 'POST') {
          requireAdmin();
          if (path === '/api/admin-center/create-user' && !(session.editUntil > Date.now())) fail('Unlock the Admin section first.',423);
          const username = text(input.username,80).toLowerCase(), name = text(input.name), role = path === '/api/employee-users' ? 'Employee' : text(input.role,40);
          if (!validUsername(username) || !name || !validPassword(input.password) || !['Employee','Partner','Franchise','Account'].includes(role)) fail('Enter a valid name, login ID, password and role.');
          if (db.users.some(u => u.username.toLowerCase() === username)) fail('This login ID is already in use.',409);
          const created = await makeUser({ username,name,password:input.password,role:role === 'Partner' ? 'Sales Agent' : role,employeeRecordId:text(input.employeeRecordId,80) });
          db.users.push(created); if (role === 'Partner') sales.attachPartnerAccount(db,created);
          dirty = true; send(null,200,{ user:publicUser(created) });
        } else if (path === '/api/partners' && method === 'POST') {
          requireAdmin(); const p = input.record;
          if (!p || p.id || !['partner-management','franchise-partners'].includes(p.module) || !text(p.title)) fail('A new partner profile is required.');
          let profile = {};
          if (p.notes?.startsWith('PARTNER_FORM:')) { try { profile = JSON.parse(p.notes.slice('PARTNER_FORM:'.length)); } catch { fail('Invalid partner profile.'); } }
          const generated = credentials.partnerCredentials(p.title,profile.mobile || p.contact);
          if (db.users.some(u => u.username.toLowerCase() === generated.username.toLowerCase())) fail('This partner login already exists.',409);
          const record = recordFrom({ ...p,notes:'PARTNER_FORM:' + JSON.stringify({ ...profile,mobile:generated.password,loginId:generated.username }) },null,user);
          const created = await makeUser({ ...generated,name:record.title,role:'Sales Agent',employeeRecordId:record.id });
          db.users.push(created); put(db,record); sales.attachPartnerAccount(db,created,{ mobile:generated.password,email:text(profile.email,160),address:text(profile.address,350) });
          log(db,user,'Created',record); dirty = true; send(null,201,{ record,user:publicUser(created) });
        } else if (path === '/api/plot-inventory' && method === 'POST') {
          requireModule('plot-management');
          const prepared = inventory.preparePlotInventory(input.entries,db.records);
          if (prepared.error) fail(prepared.error,prepared.status || 400);
          const records = [];
          for (const change of prepared.changes) {
            if (change.existing && !canModifyRecord(user,change.existing)) fail('You cannot change this plot.',403);
            const record = recordFrom({ ...change.input,kept:change.existing?.kept },change.existing,user);
            await checkAmount(change.existing,record); put(db,record); records.push(record); log(db,user,change.existing ? 'Updated' : 'Created',record);
          }
          dirty = true; send(null,200,{ records });
        } else if (path === '/api/records' && method === 'POST') {
          if (!supportedModules.has(input.module) || Object.hasOwn(operations,input.module) || !text(input.title)) fail('Use a valid module and its record form.');
          requireModule(input.module);
          const previous = input.id ? existingRecord(input.id) : null;
          if (previous && (!canModifyRecord(user,previous) || previous.module !== input.module)) fail('You cannot edit this record.',403);
          if (previous?.cancellation) fail('Cancelled bookings cannot be edited.',409);
          if (!previous && ['partner-management','franchise-partners'].includes(input.module)) fail('Create partners using the Partner Management form.');
          if (input.module === 'attendance' && !isAdmin(user)) {
            if (!/^LOCATION:-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?;accuracy:\d+/i.test(input.reference || '')) fail('Current device location is required.');
            Object.assign(input,{ title:user.name,contact:user.username,status:'Present' });
          }
          const record = recordFrom(input,previous,user);
          await checkAmount(previous,record);
          let plotRecord;
          const inventoryRecords = [];
          if (input.module === 'project-status' && Object.hasOwn(input,'plotEntries')) {
            requireModule('plot-management');
            if (input.id && previous?.reference) fail('Add more blocks in Plot Management.');
            const prepared = inventory.prepareProjectStatusPlots(record.title,record.reference,input.plotEntries,db.records.filter(r => r.id !== record.id));
            if (prepared.error) fail(prepared.error,prepared.status || 400);
            for (const { input:entry } of prepared.changes) { const r = recordFrom(entry,null,user); put(db,r); inventoryRecords.push(r); log(db,user,'Created',r); }
          }
          if (input.module === 'registration' && Object.hasOwn(input,'registrationPlotId')) {
            const plots = db.records.filter(r => r.module === 'plot-management');
            const plot = existingRecord(input.registrationPlotId);
            if (!canModifyRecord(user,plot)) fail('You cannot book this plot.',403);
            assignCustomer(db,record,previous); record.status = previous?.status || 'Booked';
            const changed = registration.prepareRegistrationPlot(record,previous,plot,plots,text(input.salesAssociateId,80));
            if (changed.error) fail(changed.error,changed.status || 400);
            record.notes = changed.notes;
            plotRecord = recordFrom({ ...plot,status:changed.plotStatus,notes:changed.plotNotes },plot,user); put(db,plotRecord); log(db,user,'Updated',plotRecord);
          }
          put(db,record);
          if (input.module === 'registration' && input.salesAssociateId) {
            sales.assignRegistrationSale(db,record.id,input.salesAssociateId,session,text(input.partnerRate,20));
            if (isAdmin(user)) partnerPortal.completeBooking(db,text(input.bookingRequestId,80),record,session);
          }
          log(db,user,previous ? 'Updated' : 'Created',record); dirty = true; send(null,200,{ record,...(plotRecord ? { plotRecord } : {}),...(inventoryRecords.length ? { inventoryRecords } : {}) });
        } else if (path === '/api/operations' && method === 'POST') {
          requireModule(input.module);
          const previous = input.id ? existingRecord(input.id) : null;
          if (previous && (previous.module !== input.module || !canModifyRecord(user,previous))) fail('You cannot edit this record.',403);
          const attendance = input.module === 'attendance-request', review = attendance && isAdmin(user);
          if (review && !previous) fail('Select an attendance request.');
          const values = validateOperation(input.module,review ? { ...JSON.parse(previous.notes.slice(operationsPrefix.length)),status:input.values?.status } : attendance ? { ...input.values,status:'Pending' } : input.values || {});
          for (const field of operations[input.module].fields) if (field.link && values[field.name] && !db.records.some(r => r.id === values[field.name] && isOperationLink(r,field.link) && canAccessRecord(user,r))) fail('Choose an existing ' + field.label.toLowerCase() + '.');
          const record = recordFrom({ module:input.module,title:attendance ? previous?.title || user.name : values.title,contact:attendance ? previous?.contact || user.username : values.contact,reference:attendance ? values.date : values.reference,amount:values.amount,status:values.status,notes:operationsPrefix + JSON.stringify(values),kept:previous?.kept },previous,user);
          await checkAmount(previous,record); put(db,record); log(db,user,previous ? 'Updated' : 'Created',record); dirty = true; send(null,200,{ record });
        } else if (path === '/api/operations/import' && method === 'POST') {
          requireModule(input.module);
          if (!['crm','visitor-management'].includes(input.module) || !Array.isArray(input.rows) || !input.rows.length || input.rows.length > 200) fail('Import 1–200 valid CRM or visitor rows.');
          const records = [];
          const key = r => JSON.stringify([r.title,r.contact,r.reference].map(v => text(v,160).toLowerCase()));
          const seen = new Set(db.records.filter(r => r.module === input.module).map(key));
          for (const row of input.rows) {
            const values = validateOperation('crm',{ title:row.name,contact:row.phone,email:row.email,reference:row.project,source:row.source,followUp:input.module === 'crm' ? row.follow_up : row.visit_date,description:row.notes });
            const record = recordFrom({ ...values,module:input.module,notes:input.module === 'crm' ? operationsPrefix + JSON.stringify(values) : [text(row.purpose),values.description].filter(Boolean).join(' — '),reference:input.module === 'crm' ? values.reference : [values.followUp,values.reference].filter(Boolean).join(' / ') },null,user);
            if (seen.has(key(record))) continue;
            seen.add(key(record)); records.push(record); put(db,record); log(db,user,'Imported',record);
          }
          dirty = true; send(null,200,{ records,skipped:input.rows.length-records.length });
        } else if (/^\/api\/records\/[^/]+(?:\/keep)?$/.test(path)) {
          const id = decodeURIComponent(path.split('/')[3]), record = existingRecord(id);
          if (!canModifyRecord(user,record)) fail('You cannot change this record.',403);
          if (method === 'DELETE' && !path.endsWith('/keep')) {
            if (record.locked || record.cancellation) fail('Protected records cannot be deleted.',409);
            db.records = db.records.filter(r => r.id !== id); log(db,user,'Deleted',record); dirty = true; send(null,200,{ deleted:record });
          } else if (method === 'POST' && path.endsWith('/keep')) { record.kept = !record.kept; record.updatedAt = timestamp(); log(db,user,record.kept ? 'Kept' : 'Unkept',record); dirty = true; send(null,200,{ record }); }
          else fail('This action is unavailable.',404);
        } else if (/^\/api\/bookings\/[^/]+\/(payment|remove-payment|booking-receipt)$/.test(path)) await payments.handlePayments(request,{},path,session,services);
        else if (path.startsWith('/api/bookings/')) await cancellation.handleCancellation(request,{},path,session,services);
        else if (path === '/api/payment-proofs' && method === 'POST') {
          requireModule('registration');
          const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(input.image || '');
          const bytes = match ? Uint8Array.from(atob(match[2]),c => c.charCodeAt(0)) : null;
          const genuine = bytes && (match[1] === 'jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : match[1] === 'png' ? [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v) : new TextDecoder().decode(bytes.subarray(8,12)) === 'WEBP');
          if (!genuine || bytes.length > 2000000) fail('Attach a JPG, PNG or WebP under 2 MB.');
          const id = randomBytes(16).toString('hex') + '.' + (match[1] === 'jpeg' ? 'jpg' : match[1]);
          db.paymentProofs[id] = { type:'image/' + match[1],data:match[2] }; dirty = true; send(null,201,{ id });
        } else if (path.startsWith('/api/payment-proofs/') && method === 'GET') {
          if (!canAccessModule(user,'registration')) fail('Registration access required.',403);
          const file = db.paymentProofs[decodeURIComponent(path.slice('/api/payment-proofs/'.length))];
          if (!file) fail('Photo not found.',404);
          result = { status:200,bytes:Uint8Array.from(atob(file.data),c => c.charCodeAt(0)),type:file.type };
        } else if (path.startsWith('/api/admin-center/')) {
          const center = createAdminCenterService({ randomBytes,prepareRegistrationPlot:registration.prepareRegistrationPlot,checkEditPassword,unlockMs:5*60*1000 });
          await center.handleAdminCenter(request,{},path,session,{ ...services,handleSales:(req,res) => sales.handleSales(req,res,session,services) });
          dirty = result?.status < 400;
        } else if (path === '/api/storage/export' && method === 'GET') {
          requireAdmin();
          const snapshot = structuredClone(db); snapshot.localSessions = {};
          send(null,200,{ format:'jigyasa-browser-backup',version:1,exportedAt:timestamp(),database:snapshot });
        } else if (path === '/api/storage/import' && method === 'POST') {
          requireAdmin(); db = validateBackup(input); dirty = true; send(null,200,{ restored:true,recordCount:db.records.length,accountCount:db.users.length });
        } else fail('This workspace action is unavailable.',404);
      }
      if (!result) fail('The workspace action did not return a result.',500);
      if (dirty && result.status < 400) {
        const snapshot = structuredClone(db);
        snapshot.storageRevision = expectedRevision + 1;
        for (const s of Object.values(snapshot.localSessions)) if (s.amountEditGrants instanceof Map) s.amountEditGrants = [...s.amountEditGrants];
        await storage.save(snapshot,expectedRevision);
      }
      return result.bytes ? new Response(result.bytes,{ status:result.status,headers:{ 'Content-Type':result.type,'Cache-Control':'no-store' } }) : Response.json(result.body,{ status:result.status,headers:{ 'Cache-Control':'no-store' } });
    } catch (error) { return Response.json({ error:error.message || 'The browser workspace could not complete this action.' },{ status:error.status || 500 }); }
  }
  return { request(url,options = {}) {
    const result = queue.then(() => lock(() => execute(url,options)));
    queue = result.catch(() => {});
    return result;
  } };
}

export const localErp = createLocalErp();
