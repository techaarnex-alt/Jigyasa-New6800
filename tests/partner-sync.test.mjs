import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalErp } from '../features/local-storage/service.js';
import config from '../features/sales-commission/partner-portal.json' with { type:'json' };

const sales = '/api/sales-commission';
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
function client(service,token = '') {
  return async (path,body) => {
    const response = await service.request(path,{ method:body ? 'POST' : 'GET',headers:{ Authorization:'Bearer ' + token },...(body ? { body:JSON.stringify(body) } : {}) });
    const result = await response.json();
    assert.ok(response.ok,path + ' ' + JSON.stringify(body) + ' ' + JSON.stringify(result));
    return result;
  };
}
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0,10);
async function office() {
  let saved = null;
  const service = createLocalErp({ storage:{ load:async () => structuredClone(saved),save:async value => { saved = structuredClone(value); } },lock:action => action() });
  const admin = client(service,(await client(service)('/api/setup',{ username:'admin',name:'Admin',password:'AdminPassword123' })).token);
  const join = async (name,mobile) => {
    const { credential } = await admin(sales,{ action:'create-agent',name,mobile,joined:'2026-12-01' });
    const login = await client(service)('/api/login',credential);
    return { see:() => client(service,login.token)(sales),act:client(service,login.token),id:(await admin(sales)).agents.find(a => a.username === credential.username).id };
  };
  const shivam = await join('Shivam Yadav','9876543210'), piyush = await join('Piyush Sharma','9876549497');
  await admin(sales,{ action:'settings',defaultRate:'7',policy:'booking',projects:[] });
  const inventory = async entries => (await admin('/api/plot-inventory',{ entries })).records;
  const plotEntry = (number,status = 'Available') => ({ entity:'plot',project:'Park',block:'A',number,status,rate:'100',area:'1000',saleValue:'100000' });
  const saved0 = await inventory([{ entity:'project',name:'Park',location:'Lucknow' },{ entity:'block',project:'Park',name:'A' },...['1','2','3','4'].map(n => plotEntry(n))]);
  const plot = number => saved0.find(r => { const p = JSON.parse(r.notes.slice('PLOT_MANAGEMENT:'.length)); return p.entity === 'plot' && p.number === number; });
  const book = async (number,agent,name = 'Buyer ' + number) => (await admin('/api/records',{ module:'registration',title:name,contact:'9811111111',registrationPlotId:plot(number).id,salesAssociateId:agent.id,notes:'REGISTRATION_FORM:' + JSON.stringify({ project:'Park',block:'A',plotNumber:number,name,mobile:'9811111111',basicPrice:'100000',bookingAmount:'10000',bookingDate:'2026-12-01' }) })).record;
  return { admin,shivam,piyush,inventory,plotEntry,plot,book };
}

test('plots, prices and new projects saved by the admin appear in the partner account',async () => {
  const { admin,shivam,inventory,book,plot } = await office();
  let portal = (await shivam.see()).portal;
  assert.equal(portal.inventory.filter(p => p.entity === 'plot').length,4,'projects are open without a separate step');
  await inventory([{ entity:'project',name:'Garden' },{ entity:'plot',project:'Garden',block:'',number:'9',status:'Hold',rate:'1',area:'10',saleValue:'500' }]);
  portal = (await shivam.see()).portal;
  assert.equal(portal.inventory.find(p => p.number === '9')?.status,'Hold');
  await book('1',shivam);
  assert.equal((await shivam.see()).portal.inventory.find(p => p.id === plot('1').id).status,'Booked');
  const save = projects => admin(sales,{ action:'portal-control',agentId:shivam.id,permissions:Object.keys(config.sections),projects,sponsorId:'',kyc:'Verified',level:'Gold' });
  await save(['Park']);
  portal = (await shivam.see()).portal;
  assert.equal(portal.inventory.some(p => p.number === '9'),false);
  assert.equal(portal.profile.kyc,'Verified');
  await save(['Park','Garden']);
  await inventory([{ entity:'project',name:'Lake' }]);
  assert.ok((await shivam.see()).portal.inventory.some(p => p.name === 'Lake'),'all projects ticked includes later ones');
});

test('a partner sees only payments made to them, never the commission still due',async () => {
  const { admin,shivam,piyush,book } = await office();
  const booking = await book('1',shivam); await book('2',shivam); await book('3',piyush);
  const none = await shivam.see();
  assert.equal(none.payments.length,0);
  assert.equal(none.portal.rows.length,0);
  const sale = (await admin(sales)).assignments.find(a => a.plotNumber === '1');
  assert.equal(sale.earned,70000);
  await admin(sales,{ action:'commission-state',id:sale.id,decision:'Approved' });
  assert.equal((await shivam.see()).portal.rows.some(r => /approved/i.test(r.name)),false);
  await assert.rejects(admin(sales,{ action:'payment',id:sale.id,requestId:'too-much',amount:'2500',method:'Cash',date:today() }));
  await admin(`/api/bookings/${booking.id}/payment`,{ amount:'56000',date:today(),mode:'Cheque',reference:'CHQ1' });
  const { payment } = await admin(sales,{ action:'payment',id:sale.id,requestId:'r1',amount:'2500',method:'UPI',reference:'UPI1',date:today() });

  const seen = await shivam.see();
  assert.deepEqual(seen.payments.map(p => [p.amount,p.plotNumber,p.reference]),[[250000,'1','UPI1']]);
  assert.equal(seen.payments[0].by,undefined);
  assert.equal(seen.assignments.find(a => a.plotNumber === '1').paid,250000);
  const notice = seen.portal.rows.find(r => r.section === 'notifications');
  assert.match(notice.notes,/2,500.*Plot 1.*UPI1/);
  for (const item of [...seen.assignments,...seen.agents]) for (const key of ['earned','pending','payable','recovery','approval','rate','basis','policy','override','discount','refund','source','state','reason','adjustment'])
    assert.equal(Object.hasOwn(item,key),false,key);
  assert.equal(/700000|450000/.test(JSON.stringify(seen)),false,'whole and remaining commission are not sent');
  assert.deepEqual(await admin(sales + '?viewAs=' + shivam.id),seen);
  assert.equal((await piyush.see()).payments.length,0);

  await admin(sales,{ action:'reverse-payment',id:sale.id,paymentId:payment.id,requestId:'r2',reason:'Wrong account' });
  assert.equal((await shivam.see()).payments.reduce((n,p) => n + p.amount,0),0);
  const full = (await admin(sales)).assignments.find(a => a.plotNumber === '1');
  assert.equal(full.payable,462000,'later receipts accrue at the approved rate');
});

test('customer receipts, tasks, announcements and cancellation reach the partner',async () => {
  const { admin,shivam,book,plot } = await office();
  const booking = await book('1',shivam);
  await admin(`/api/bookings/${booking.id}/payment`,{ amount:'5000',date:today(),mode:'Cash' });
  let seen = await shivam.see();
  assert.equal(seen.portal.customers[0].received,1500000);
  assert.equal(seen.portal.customers[0].remaining,8500000);
  assert.equal(seen.assignments[0].received,1500000);
  await admin(sales,{ action:'add-task',agentId:shivam.id,title:'Call buyer',due:today() });
  // Targets and Marketing Resources were taken out of the partner portal.
  for (const section of ['targets','resources']) {
    assert.equal(Object.hasOwn(config.sections,section),false);
    await assert.rejects(admin(sales,{ action:'portal-save',section,agentId:shivam.id,name:'Target',period:today().slice(0,7),amount:'500000' }));
  }
  await admin(sales,{ action:'portal-save',section:'notifications',agentId:'',name:'Office closed',notes:'Holiday' });
  seen = await shivam.see();
  assert.equal(seen.tasks[0].title,'Call buyer');
  assert.ok(seen.portal.rows.some(r => r.name === 'Office closed') && seen.portal.rows.some(r => r.name === 'Task due: Call buyer'));
  const { id:photo } = await admin('/api/payment-proofs',{ image:'data:image/png;base64,' + png });
  await admin(`/api/bookings/${booking.id}/cancel`,{ date:today(),reason:'Buyer request',charge:'0',months:'3',application:photo });
  seen = await shivam.see();
  assert.equal(seen.portal.inventory.find(p => p.id === plot('1').id).status,'Available');
  assert.equal(seen.portal.customers[0].status,'Cancelled');
  assert.equal(seen.portal.customers[0].received,1500000);
  assert.equal(seen.portal.customers[0].remaining,0);
  assert.equal(seen.assignments[0].status,'Cancelled');
});

test('a booking request follows what the admin does with the plot',async () => {
  const { admin,shivam,piyush,book,plot } = await office();
  const ask = number => shivam.act(sales,{ action:'portal-save',section:'bookings',name:'Rohit',mobile:'9000000005',plotId:plot(number).id,bookingAmount:'1000',plan:'Installments (EMI)',emiDuration:'12 months',paymentMode:'Cash' });
  await ask('1'); await ask('2');
  await book('1',shivam); await book('2',piyush);
  const rows = (await shivam.see()).portal.rows.filter(r => r.section === 'bookings');
  assert.equal(rows.find(r => r.plotNumber === '1').status,'Registered');
  assert.equal(rows.find(r => r.plotNumber === '2').status,'Pending');
  assert.match(rows.find(r => r.plotNumber === '2').response,/now booked/);
  assert.equal((await admin(sales)).portal.rows.find(r => r.plotNumber === '1').status,'Registered');
});

test('a partner booking request reaches the admin with every detail and closes when it is registered',async () => {
  const { admin,shivam,piyush,plot } = await office();
  const ask = values => shivam.act(sales,{ action:'portal-save',section:'bookings',name:'Rohit Singh',mobile:'9000000005',guardianName:'Mahesh Singh',email:'rohit@example.com',address:'12 MG Road, Lucknow',plotId:plot('1').id,bookingAmount:'5000',plan:'Installments (EMI)',emiDuration:'24 months',paymentMode:'UPI',discount:'2000',notes:'Corner side please',...values });
  await assert.rejects(ask({ emiDuration:'' }));
  await assert.rejects(ask({ plan:'Later' }));
  await ask();
  const [request] = (await admin('/api/records')).bookingRequests;
  assert.deepEqual([request.agentName,request.name,request.guardianName,request.email,request.address,request.project,request.block,request.plotNumber,request.price,request.bookingAmount,request.emiDuration,request.paymentMode,request.discount,request.unavailable],
    ['Shivam Yadav','Rohit Singh','Mahesh Singh','rohit@example.com','12 MG Road, Lucknow','Park','A','1',10000000,500000,'24 months','UPI',200000,'']);
  await ask({ plotId:plot('2').id,plan:'Full Payment' });
  const register = (number,agent,extra) => admin('/api/records',{ module:'registration',title:'Rohit Singh',contact:'9000000005',registrationPlotId:plot(number).id,salesAssociateId:agent.id,notes:'REGISTRATION_FORM:' + JSON.stringify({ project:'Park',block:'A',plotNumber:number,name:'Rohit Singh',mobile:'9000000005',basicPrice:'100000',bookingAmount:'5000',bookingDate:'2026-12-01' }),...extra });
  const { record } = await register('1',shivam,{ bookingRequestId:request.id });
  let left = (await admin('/api/records')).bookingRequests;
  assert.deepEqual(left.map(r => r.plotNumber),['2']);
  const seen = (await shivam.see()).portal.rows.find(r => r.id === request.id);
  assert.deepEqual([seen.status,seen.bookingId],['Registered',record.id]);
  // The other plot goes to somebody else: the admin is told instead of booking it twice.
  await register('2',piyush,{ bookingRequestId:left[0].id });
  left = (await admin('/api/records')).bookingRequests;
  assert.match(left[0].unavailable,/now booked/);
  await admin(sales,{ action:'portal-review',id:left[0].id,status:'Rejected',response:'Plot given to another buyer' });
  assert.equal((await admin('/api/records')).bookingRequests.length,0);
});
