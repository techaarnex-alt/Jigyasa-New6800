import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalErp } from '../features/local-storage/service.js';
import config from '../features/sales-commission/partner-portal.json' with { type:'json' };

function memoryStorage() {
  let snapshot = null;
  return { async load() { return structuredClone(snapshot); },async save(value,expectedRevision) {
    if (expectedRevision !== undefined && (snapshot?.storageRevision || 0) !== expectedRevision) throw Object.assign(new Error('Another tab changed this workspace.'),{ status:409 });
    snapshot = structuredClone(value);
  } };
}
function client(service,token = '') {
  return async (path,body,method = body ? 'POST' : 'GET') => {
    const response = await service.request(path,{ method,headers:{ Authorization:'Bearer ' + token },...(body ? { body:JSON.stringify(body) } : {}) });
    return { status:response.status,body:await response.json() };
  };
}
async function setup(storage = memoryStorage()) {
  const service = createLocalErp({ storage,lock:action => action() });
  const initial = await client(service)('/api/setup',{ username:'admin',name:'Admin',password:'AdminPassword123' });
  assert.equal(initial.status,201,JSON.stringify(initial.body));
  return { storage,service,token:initial.body.token,admin:client(service,initial.body.token) };
}
async function partner(admin,name = 'Piyush Sharma',mobile = '9876543210') {
  const result = await admin('/api/sales-commission',{ action:'create-agent',name,mobile,joined:'2026-12-28' });
  assert.equal(result.status,200,JSON.stringify(result.body));
  return result.body.credential;
}
async function plots(admin) {
  const result = await admin('/api/plot-inventory',{ entries:[{ entity:'project',name:'Park',location:'Lucknow' },{ entity:'block',project:'Park',name:'A' },{ entity:'plot',project:'Park',block:'A',number:'1',status:'Available',rate:'100',area:'1000',saleValue:'100000' }] });
  assert.equal(result.status,200,JSON.stringify(result.body));
  return result.body.records.find(r => JSON.parse(r.notes.slice('PLOT_MANAGEMENT:'.length)).entity === 'plot');
}

test('browser-only setup, hashed login and sessions survive a service reload',async () => {
  const { storage,service,token } = await setup();
  const saved = await storage.load();
  assert.equal(saved.users[0].passwordAlgorithm,'PBKDF2-SHA-256');
  assert.equal(saved.users[0].password,undefined);
  assert.equal(JSON.stringify(saved).includes('AdminPassword123'),false);
  const reloaded = createLocalErp({ storage,lock:action => action() });
  assert.equal((await client(reloaded,token)('/api/records')).status,200);
  assert.equal((await client(reloaded)('/api/setup-status')).body.setupRequired,false);
  assert.equal((await client(service)('/api/setup',{ username:'another',name:'Another',password:'Password123' })).status,409);
  assert.equal((await client(reloaded)('/api/login',{ username:'admin',password:'wrong' })).status,401);
});

test('both partner creation forms open the full portal without a network server',async () => {
  const { service,admin } = await setup();
  const first = await partner(admin);
  const legacy = await admin('/api/partners',{ record:{ module:'partner-management',title:'Rakesh Sharma',contact:'9876541234',notes:'PARTNER_FORM:{"name":"Rakesh Sharma","mobile":"9876541234"}' } });
  assert.equal(legacy.status,201);
  for (const credential of [first,{ username:legacy.body.user.username,password:'9876541234' }]) {
    const signedIn = await client(service)('/api/login',{ ...credential,accessType:'Partner' });
    assert.equal(signedIn.status,200,JSON.stringify(signedIn.body));
    const account = client(service,signedIn.body.token);
    const result = await account('/api/sales-commission');
    assert.equal(result.status,200);
    assert.deepEqual(result.body.portal.permissions,Object.keys(config.sections));
    assert.equal((await account('/api/records')).body.user.role,'Sales Agent');
    assert.equal((await account('/api/users')).status,403);
    assert.equal((await account('/api/storage/export')).status,403);
  }
});

test('inventory assignments, CRM and documents persist and remain isolated by account',async () => {
  const { service,storage,admin } = await setup();
  const first = await partner(admin), second = await partner(admin,'Second Partner','9876549999');
  await plots(admin);
  const agents = (await admin('/api/sales-commission')).body.agents;
  const id = agents.find(a => a.username === first.username).id;
  assert.equal((await admin('/api/sales-commission',{ action:'portal-control',agentId:id,permissions:Object.keys(config.sections),projects:['Park'],sponsorId:'',kyc:'Verified',level:'Senior' })).status,200);
  const login = await client(service)('/api/login',first), loginTwo = await client(service)('/api/login',second);
  const own = client(service,login.body.token), other = client(service,loginTwo.body.token);
  assert.equal((await own('/api/sales-commission')).body.portal.inventory.length,3);
  assert.equal((await own('/api/sales-commission',{ action:'portal-save',section:'leads',name:'Buyer',mobile:'8765432109',project:'Park',budget:'100000',status:'Interested' })).status,200);
  const file = { name:'kyc.pdf',type:'application/pdf',data:Buffer.from('%PDF-1.4\nlocal test').toString('base64') };
  const doc = await own('/api/sales-commission',{ action:'portal-save',section:'documents',name:'KYC',category:'KYC',file });
  assert.equal(doc.status,200);
  assert.equal((await other('/api/sales-commission')).body.portal.rows.length,0);
  assert.equal((await other('/api/sales-commission',{ action:'portal-file',id:doc.body.id })).status,404);
  const reloaded = createLocalErp({ storage,lock:action => action() });
  assert.equal((await client(reloaded,login.body.token)('/api/sales-commission',{ action:'portal-file',id:doc.body.id })).body.file.data,file.data);
});

test('local registration, receipts and commission assignment share the same records',async () => {
  const { service,admin } = await setup();
  const credential = await partner(admin), plot = await plots(admin);
  const agent = (await admin('/api/sales-commission')).body.agents[0];
  const booking = await admin('/api/records',{ module:'registration',title:'Buyer',contact:'9876543333',registrationPlotId:plot.id,salesAssociateId:agent.id,notes:'REGISTRATION_FORM:' + JSON.stringify({ project:'Park',block:'A',plotNumber:'1',name:'Buyer',mobile:'9876543333',basicPrice:'100000',bookingAmount:'1000',bookingDate:'2026-12-01',emiMonths:'12' }) });
  assert.equal(booking.status,200,JSON.stringify(booking.body));
  const receipt = await admin(`/api/bookings/${booking.body.record.id}/payment`,{ amount:'500',date:'2026-12-02',mode:'Cash' });
  assert.equal(receipt.status,200,JSON.stringify(receipt.body));
  assert.equal(receipt.body.record.payments[0].amount,500);
  const login = await client(service)('/api/login',credential);
  const result = await client(service,login.body.token)('/api/sales-commission');
  assert.equal(result.body.assignments.length,1);
  assert.equal(result.body.portal.customers[0].payments.length,1);
  assert.equal(result.body.portal.customers[0].received,150000);
  const duplicate = await admin('/api/records',{ module:'registration',title:'Other',registrationPlotId:plot.id,notes:'REGISTRATION_FORM:{"project":"Park","block":"A","plotNumber":"1","name":"Other","basicPrice":"100000"}' });
  assert.equal(duplicate.status,409);
});

test('backup round-trip restores all data, rejects invalid backups and invalidates sessions',async () => {
  const { storage,service,admin,token } = await setup();
  await partner(admin); await plots(admin);
  const backup = await admin('/api/storage/export');
  assert.equal(backup.status,200);
  assert.deepEqual(backup.body.database.localSessions,{});
  const before = JSON.stringify(await storage.load());
  assert.equal((await admin('/api/storage/import',{ format:'wrong' })).status,400);
  assert.equal(JSON.stringify(await storage.load()),before);
  const restored = await admin('/api/storage/import',backup.body);
  assert.equal(restored.status,200);
  assert.equal((await client(service,token)('/api/records')).status,401);
  const login = await client(service)('/api/login',{ username:'admin',password:'AdminPassword123' });
  assert.equal(login.status,200);
  const records = await client(service,login.body.token)('/api/records');
  assert.equal(records.body.records.length,3);
});

test('local password changes invalidate other sessions and never store the new password',async () => {
  const { storage,service,admin } = await setup();
  const second = await client(service)('/api/login',{ username:'admin',password:'AdminPassword123' });
  assert.equal((await admin('/api/password',{ currentPassword:'wrong',newPassword:'ChangedPassword123' })).status,400);
  assert.equal((await admin('/api/password',{ currentPassword:'AdminPassword123',newPassword:'ChangedPassword123' })).status,200);
  assert.equal((await client(service,second.body.token)('/api/records')).status,401);
  assert.equal((await client(service)('/api/login',{ username:'admin',password:'AdminPassword123' })).status,401);
  assert.equal((await client(service)('/api/login',{ username:'admin',password:'ChangedPassword123' })).status,200);
  assert.equal(JSON.stringify(await storage.load()).includes('ChangedPassword123'),false);
});

test('failed storage writes report failure and leave the last saved workspace intact',async () => {
  const memory = memoryStorage(); let full = false;
  const storage = { load:() => memory.load(),save:async value => { if (full) throw new Error('Browser storage is full.'); await memory.save(value); } };
  const { admin } = await setup(storage);
  full = true;
  const result = await admin('/api/records',{ module:'daybook',title:'Not saved',amount:'123' });
  assert.equal(result.status,500);
  assert.match(result.body.error,/storage is full/);
  assert.equal((await memory.load()).records.length,0);
});

test('competing local booking requests cannot claim the same plot',async () => {
  const { service,admin } = await setup();
  const credential = await partner(admin), plot = await plots(admin);
  const agent = (await admin('/api/sales-commission')).body.agents[0];
  await admin('/api/sales-commission',{ action:'portal-control',agentId:agent.id,permissions:Object.keys(config.sections),projects:['Park'],sponsorId:'',kyc:'Pending',level:'' });
  const login = await client(service)('/api/login',credential), own = client(service,login.body.token);
  const request = { action:'portal-save',section:'bookings',name:'Buyer',mobile:'9876542222',plotId:plot.id,bookingAmount:'1000',plan:'Full Payment',paymentMode:'Cash' };
  const results = await Promise.all([own('/api/sales-commission',request),own('/api/sales-commission',request)]);
  assert.deepEqual(results.map(r => r.status).sort(),[200,409]);
});

test('independent browser tabs cannot silently overwrite each other when Web Locks are unavailable',async () => {
  const { storage,token } = await setup();
  const first = createLocalErp({ storage,lock:action => action() }), second = createLocalErp({ storage,lock:action => action() });
  const responses = await Promise.all([client(first,token)('/api/records',{ module:'daybook',title:'First',amount:'100' }),client(second,token)('/api/records',{ module:'daybook',title:'Second',amount:'200' })]);
  assert.deepEqual(responses.map(r => r.status).sort(),[200,409]);
  assert.equal((await storage.load()).records.length,1);
  const failed = responses[0].status === 409 ? { module:'daybook',title:'First',amount:'100' } : { module:'daybook',title:'Second',amount:'200' };
  assert.equal((await client(second,token)('/api/records',failed)).status,200);
  assert.equal((await storage.load()).records.length,2);
});

test('browser amount editing requires the current password and grants survive reload',async () => {
  const { storage,admin,token } = await setup();
  const record = await admin('/api/records',{ module:'daybook',title:'Entry',amount:'100' });
  const id = record.body.record.id;
  assert.equal((await admin('/api/records',{ id,module:'daybook',title:'Entry',amount:'200' })).status,423);
  assert.equal((await admin('/api/amount-edit/unlock',{ id,kind:'record',password:'wrong' })).status,403);
  const grant = await admin('/api/amount-edit/unlock',{ id,kind:'record',password:'AdminPassword123' });
  assert.equal(grant.status,200);
  const reloaded = createLocalErp({ storage,lock:action => action() });
  const updated = await reloaded.request('/api/records',{ method:'POST',headers:{ Authorization:'Bearer ' + token,'X-Amount-Edit-Token':grant.body.token },body:JSON.stringify({ id,module:'daybook',title:'Entry',amount:'200' }) });
  assert.equal(updated.status,200);
  assert.equal((await updated.json()).record.amount,'200');
});

test('an administrator can open a partner account and sees exactly what that partner sees',async () => {
  const { service,admin } = await setup();
  const first = await partner(admin), second = await partner(admin,'Ravi Kumar','9123456780');
  const agents = (await admin('/api/sales-commission')).body.agents;
  const own = agents.find(a => a.username === first.username), other = agents.find(a => a.username === second.username);
  await admin('/api/sales-commission',{ action:'portal-control',agentId:own.id,permissions:['leads','profile'],projects:[],kyc:'Pending' });
  assert.equal((await admin('/api/sales-commission',{ action:'portal-save',section:'leads',agentId:own.id,name:'Own lead',mobile:'9000000001' })).status,200);
  const login = await client(service)('/api/login',first);
  const partnerClient = client(service,login.body.token);
  const seen = await partnerClient('/api/sales-commission'), opened = await admin('/api/sales-commission?viewAs=' + own.id);
  assert.equal(opened.status,200,JSON.stringify(opened.body));
  assert.deepEqual(opened.body,seen.body);
  assert.equal(opened.body.portal.rows[0].name,'Own lead');
  assert.deepEqual(opened.body.portal.permissions,['leads','profile']);
  assert.equal(opened.body.settings,undefined);

  assert.equal((await partnerClient('/api/sales-commission?viewAs=' + other.id)).status,403);
  assert.equal((await admin('/api/sales-commission?viewAs=missing')).status,404);
  await admin('/api/sales-commission',{ action:'agent-active',id:own.id,active:false });
  assert.equal((await partnerClient('/api/sales-commission')).status,401);
  assert.equal((await admin('/api/sales-commission?viewAs=' + own.id)).body.agents[0].id,own.id);
  assert.equal((await admin('/api/users')).status,200);
});
