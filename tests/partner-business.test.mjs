import assert from 'node:assert/strict';
import { test } from 'node:test';
import sales from '../software/sales-commission.cjs';
import portal from '../software/partner-portal.cjs';

function fixture() {
  const plot = (id, p) => ({ id, module:'plot-management', notes:'PLOT_MANAGEMENT:' + JSON.stringify(p) });
  return { users:[{ username:'one',role:'Sales Agent' },{ username:'two',role:'Sales Agent' }], records:[
    plot('project',{ entity:'project',name:'Park',location:'Lucknow' }),
    plot('plot',{ entity:'plot',project:'Park',block:'A',number:'1',status:'Available',saleValue:'100000',area:'1000',buyerName:'Private buyer',bankNumber:'SECRET' }),
    plot('hidden',{ entity:'plot',project:'Private',number:'1',status:'Available',saleValue:'100' }),
  ], salesCommission:{ nextAgent:3,agents:[{ id:'a',username:'one',name:'One',active:true,projects:['Park'],bankNumber:'12345678' },{ id:'b',username:'two',name:'Two',active:true,projects:['Park'] }], assignments:[],payments:[],audit:[],settings:{ defaultRate:0,projects:{},policy:'sale' } } };
}
function client(db, role = 'Sales Agent', username = 'one') {
  let queue = Promise.resolve();
  return async input => {
    let result;
    await sales.handleSales({ method:input ? 'POST' : 'GET',headers:{} },{}, { role,username }, {
      isAdmin:s => s.role === 'Admin',readDatabase:async () => db,writeDatabase:async () => {},readBody:async () => input,
      revoke:() => {},
      serializeDatabaseMutation:action => { const next = queue.then(action); queue = next.catch(() => {}); return next; },
      send:(_,status,body) => { result = { status,body }; },
    });
    return result;
  };
}
const lead = (name = 'Buyer',mobile = '9876543210') => ({ action:'portal-save',section:'leads',name,mobile,project:'Park',status:'New Lead',notes:'First call',budget:'100000' });
const booking = { action:'portal-save',section:'bookings',name:'Buyer',mobile:'9876543210',plotId:'plot',bookingAmount:'1000',plan:'Full Payment',paymentMode:'Cash',discount:'0' };

test('a co-partner earns commission at their own rate on an assigned booking', async () => {
  const db = fixture();
  const admin = client(db, 'Admin');
  db.salesCommission.agents[1].rate = 700;
  const profile = { action:'edit-agent', id:'a', name:'One', mobile:'9876543210',
    joined:'2026-01-01', sponsorId:'b', rate:'5', plotTarget:'12' };
  assert.equal((await admin({ ...profile, plotTarget:'1.5' })).status, 400);
  assert.equal((await admin(profile)).status, 200);
  const { plotTarget, ...olderProfile } = profile;
  assert.equal((await admin(olderProfile)).status, 200);
  assert.equal(db.salesCommission.agents[0].plotTarget, 12);
  assert.equal((await admin({ ...profile, id:'b', sponsorId:'a' })).status, 409);
  assert.equal(db.salesCommission.agents[0].sponsorId, 'b');
  db.records.push({ id:'booking', module:'registration', status:'Sold',
    notes:'REGISTRATION_FORM:' + JSON.stringify({ project:'Park', block:'A', plotNumber:'1', totalPrice:'100000', bookingAmount:'66000' }) });
  sales.assignRegistrationSale(db, 'booking', 'a', { username:'admin' });
  const result = await admin();
  assert.equal(result.body.assignments[0].agentId, 'a');
  assert.equal(result.body.assignments[0].rate, 500);
  assert.equal(result.body.assignments[0].commissionBase, 6600000);
  assert.equal(result.body.assignments[0].earned, 330000);
  assert.equal((await client(db, 'Sales Agent', 'two')()).body.assignments.length, 0);
});

test('partner sees only assigned inventory and masked bank details',async () => {
  const result = await client(fixture())();
  assert.equal(result.status,200);
  assert.equal(result.body.portal.inventory.some(p => p.id === 'hidden'),false);
  assert.equal(result.body.portal.inventory.find(p => p.id === 'plot').buyerName,undefined);
  assert.equal(result.body.portal.profile.bankNumber,'••••5678');
  assert.equal(JSON.stringify(result.body).includes('SECRET'),false);
});
test('lead ownership, duplicate detection and history are enforced',async () => {
  const db = fixture(), one = client(db), two = client(db,'Sales Agent','two');
  const first = await one(lead()); assert.equal(first.status,200);
  assert.equal((await two()).body.portal.rows.length,0);
  assert.equal((await two(lead('Other'))).status,409);
  assert.equal((await two({ ...lead(),id:first.body.id })).status,404);
  assert.equal((await one({ ...lead(),id:first.body.id,status:'Interested',notes:'Follow up tomorrow' })).status,200);
  assert.equal(db.salesCommission.portalRows[0].history.length,2);
  assert.equal(db.salesCommission.portalRows[0].budget,10000000);
});
test('module permissions are checked by backend and cannot be self-granted',async () => {
  const db = fixture(); db.salesCommission.agents[0].permissions = ['profile'];
  const one = client(db);
  assert.equal((await one(lead())).status,403);
  assert.equal((await one({ action:'portal-control',agentId:'a',permissions:portal.sections,projects:['Park'],kyc:'Verified' })).status,403);
  assert.equal((await one()).body.portal.inventory.length,0);
  assert.equal((await one({ action:'settings' })).status,403);
  assert.equal((await one({ action:'portal-save',section:'__proto__' })).status,403);
});
test('suspended accounts cannot submit or download portal records',async () => {
  const db = fixture(); db.salesCommission.agents[0].active = false;
  const one = client(db);
  assert.equal((await one(lead())).status,403);
  assert.equal((await one({ action:'portal-file',id:'anything' })).status,403);
});
test('concurrent booking requests serialize and reject duplicate plot reservations',async () => {
  const db = fixture(), one = client(db);
  const results = await Promise.all([one(booking),one(booking)]);
  assert.deepEqual(results.map(r => r.status).sort(),[200,409]);
  const row = db.salesCommission.portalRows[0];
  assert.equal(row.price,10000000);
  assert.equal(row.status,'Pending');
  assert.equal(db.records.find(r => r.id === 'plot').notes.includes('Available'),true);
  assert.equal((await one({ ...booking,plotId:'hidden' })).status,404);
});
test('booking price comes from inventory and requests never approve themselves',async () => {
  const db = fixture(), one = client(db);
  const r = await one({ ...booking,price:'1',status:'Registered' });
  assert.equal(r.status,200);
  assert.equal(db.salesCommission.portalRows[0].price,10000000);
  assert.equal(db.salesCommission.portalRows[0].status,'Pending');
  assert.equal((await one({ action:'portal-review',id:r.body.id,status:'Registered' })).status,403);
  assert.equal((await client(db,'Admin')({ action:'portal-review',id:r.body.id,status:'Registered',bookingId:'missing' })).status,400);
});
test('admin project and permission controls reject circular sponsors',async () => {
  const db = fixture(), admin = client(db,'Admin');
  const control = { action:'portal-control',agentId:'a',permissions:['leads','projects'],projects:['Park'],sponsorId:'b',kyc:'Verified',level:'Senior' };
  assert.equal((await admin(control)).status,200);
  assert.equal((await admin({ ...control,agentId:'b',sponsorId:'a' })).status,409);
  assert.equal((await admin({ ...control,projects:['Nonexistent'] })).status,400);
  assert.equal((await admin({ ...control,permissions:['not-a-module'] })).status,400);
  assert.equal(db.salesCommission.audit.length,1);
});
test('confidential documents require owner permission and validated content',async () => {
  const db = fixture(), one = client(db), two = client(db,'Sales Agent','two');
  const file = { name:'agreement.pdf',type:'application/pdf',data:Buffer.from('%PDF-1.4\nTest document').toString('base64') };
  const result = await one({ action:'portal-save',section:'documents',name:'Agreement',category:'KYC',file });
  assert.equal(result.status,200);
  assert.equal((await one()).body.portal.rows[0].file,undefined);
  assert.equal((await one({ action:'portal-file',id:result.body.id })).body.file.data,file.data);
  assert.equal((await two({ action:'portal-file',id:result.body.id })).status,404);
  db.salesCommission.agents[0].permissions = ['profile'];
  assert.equal((await one({ action:'portal-file',id:result.body.id })).status,404);
  assert.equal((await two({ action:'portal-save',section:'documents',name:'Bad',category:'KYC',file:{ ...file,data:Buffer.from('<script>bad</script>').toString('base64') } })).status,400);
});
test('resources and announcements are published by admins and scoped to assigned projects',async () => {
  const db = fixture(), one = client(db), admin = client(db,'Admin');
  assert.equal((await one({ action:'portal-save',section:'notifications',name:'Unauthorized',notes:'Hi' })).status,403);
  const r = await admin({ action:'portal-save',section:'notifications',name:'Launch',notes:'Project launch' });
  assert.equal(r.status,200);
  assert.equal((await one()).body.portal.rows.length,1);
  assert.equal((await one({ action:'portal-read',id:r.body.id })).status,200);
  assert.deepEqual((await one()).body.portal.read,[r.body.id]);
  assert.equal((await admin({ action:'portal-review',id:r.body.id,status:'Withdrawn' })).status,200);
  assert.equal((await one()).body.portal.rows.length,0);
});
test('team exposes safe hierarchy fields without other partners private details',async () => {
  const db = fixture(); Object.assign(db.salesCommission.agents[1],{ sponsorId:'a',bankNumber:'PRIVATEBANK',email:'private@example.test',mobile:'PRIVATEPHONE' });
  const result = await client(db)();
  assert.equal(result.body.portal.team.length,2);
  assert.equal(result.body.portal.team.find(a => a.id === 'b').email,undefined);
  assert.equal(JSON.stringify(result.body).includes('PRIVATEBANK'),false);
});

test('disabling earnings and wallet removes commission amounts from API responses',async () => {
  const db = fixture();
  db.records.push({ id:'reg',module:'registration',status:'Booked',notes:'REGISTRATION_FORM:' + JSON.stringify({ project:'Park',block:'A',plotNumber:'1',name:'Buyer',basicPrice:'100000',bookingAmount:'1000',bookingDate:'2026-12-01' }) });
  db.salesCommission.assignments.push({ id:'sale',agentId:'a',sourceKey:'booking:reg',discount:0,refund:0,state:'Pending Approval',source:{},createdAt:'2026-12-01' });
  db.salesCommission.agents[0].permissions = ['sales'];
  const result = await client(db)();
  assert.equal(result.body.assignments.length,1);
  assert.equal(result.body.assignments[0].earned,undefined);
  assert.equal(result.body.assignments[0].rate,undefined);
  assert.equal(result.body.assignments[0].commissionPercent,undefined);
  assert.equal(result.body.assignments[0].source,undefined);
  assert.equal(result.body.assignments[0].net,10000000);
  assert.deepEqual(result.body.payments,[]);
});

test('profile photograph requires profile permission and valid image bytes',async () => {
  const db = fixture(), one = client(db);
  const file = { name:'photo.png',type:'image/png',data:Buffer.from([137,80,78,71,13,10,26,10,0,0]).toString('base64') };
  assert.equal((await one({ action:'portal-photo',file })).status,200);
  assert.ok((await one()).body.portal.profile.photograph.startsWith('data:image/png;base64,'));
  db.salesCommission.agents[0].permissions = [];
  assert.equal((await one({ action:'portal-photo',file })).status,403);
});

test('due reminders use account permissions and support read state',async () => {
  const db = fixture(), one = client(db);
  const result = await one({ ...lead(),due:'2020-01-01T10:00' });
  const notification = (await one()).body.portal.rows.find(r => r.section === 'notifications');
  assert.ok(notification.id.startsWith('notice:'));
  assert.equal((await one({ action:'portal-read',id:notification.id })).status,200);
  assert.ok((await one()).body.portal.read.includes(notification.id));
  assert.equal((await client(db,'Sales Agent','two')({ action:'portal-read',id:notification.id })).status,404);
  assert.equal((await one({ action:'portal-upgrade',username:'two' })).status,404);
  assert.equal(result.status,200);
});

test('explicit legacy upgrade preserves account credentials and source records',async () => {
  const db = fixture();
  db.users.push({ username:'legacy',role:'Partner',name:'Legacy Partner',passwordHash:'preserved-hash',salt:'preserved-salt',employeeRecordId:'legacy-profile' });
  db.records.push({ id:'legacy-profile',module:'partner-management',notes:'PARTNER_FORM:{"mobile":"9876543210"}' });
  const admin = client(db,'Admin');
  assert.equal((await admin()).body.portal.legacyAccounts.length,1);
  assert.equal((await admin({ action:'portal-upgrade',username:'legacy' })).status,200);
  const account = db.users.find(u => u.username === 'legacy');
  assert.equal(account.role,'Sales Agent');
  assert.equal(account.passwordHash,'preserved-hash');
  assert.equal(account.salt,'preserved-salt');
  assert.equal(db.records.filter(r => r.id === 'legacy-profile').length,1);
  assert.ok(db.salesCommission.agents.some(a => a.username === 'legacy' && a.mobile === '9876543210'));
  assert.equal((await client(db,'Sales Agent','legacy')()).status,200);
});
