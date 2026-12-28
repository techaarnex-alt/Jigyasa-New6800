import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalErp } from '../features/local-storage/service.js';
import { bookingPrice } from '../features/erp-core/booking-price.js';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0,10);
async function office() {
  let saved = null;
  const service = createLocalErp({ storage:{ load:async () => structuredClone(saved),save:async value => { saved = structuredClone(value); } },lock:action => action() });
  const as = token => async (path,body) => {
    const response = await service.request(path,{ method:body ? 'POST' : 'GET',headers:{ Authorization:'Bearer ' + token },...(body ? { body:JSON.stringify(body) } : {}) });
    return { status:response.status,body:await response.json() };
  };
  const admin = as((await as('')('/api/setup',{ username:'admin',name:'Admin',password:'AdminPassword123' })).body.token);
  const { credential } = (await admin('/api/sales-commission',{ action:'create-agent',name:'Shivam Yadav',mobile:'9876543210',joined:'2026-12-01' })).body;
  await admin('/api/sales-commission',{ action:'settings',defaultRate:'10',policy:'full-payment',projects:[] });
  const partner = as((await as('')('/api/login',credential)).body.token);
  const { records } = (await admin('/api/plot-inventory',{ entries:[{ entity:'project',name:'Park' },
    { entity:'plot',project:'Park',block:'',number:'1',status:'Available',width:'25',height:'40',area:'1000',corner:'Yes',plc:'Yes',plcPercent:'10',rate:'100',basicValue:'100000',plcAmount:'10000',saleValue:'110000' }] })).body;
  const plot = records.find(r => r.title === '1'), agent = (await admin('/api/sales-commission')).body.agents[0];
  const details = { project:'Park',block:'',plotNumber:'1',name:'Buyer',mobile:'9811111111',basicPrice:'100000',bookingAmount:'10000',bookingDate:'2026-12-01' };
  const book = (extra = {},rest = {}) => admin('/api/records',{ module:'registration',title:'Buyer',contact:'9811111111',registrationPlotId:plot.id,salesAssociateId:agent.id,notes:'REGISTRATION_FORM:' + JSON.stringify({ ...details,...extra }),...rest });
  return { admin,partner,book,details };
}
const read = record => JSON.parse(record.notes.slice('REGISTRATION_FORM:'.length));

test('booking total adds PLC on the basic price and optional development charges',() => {
  assert.deepEqual(bookingPrice({ basicPrice:'100000',plcPercent:'10',developmentCharges:'5000' }),{ basic:100000,plc:10000,development:5000,total:115000 });
  assert.equal(bookingPrice({ basicPrice:'100000',plcPercent:'0',developmentCharges:'' }).total,100000);
});

test('the buyer owes PLC and development charges, and commission leaves development charges out',async () => {
  const { admin,partner,book } = await office();
  const { status,body } = await book({ plcPercent:'10',plcAmount:'1',developmentCharges:'5000',totalPrice:'1' });
  assert.equal(status,200,JSON.stringify(body));
  assert.deepEqual([read(body.record).plcAmount,read(body.record).totalPrice],['10000','115000'],'the total is worked out again when saving');
  let sale = (await admin('/api/sales-commission')).body.assignments[0];
  assert.deepEqual([sale.net,sale.developmentCharges,sale.outstanding,sale.earned],[11000000,500000,10500000,1100000]);
  const seen = (await partner('/api/sales-commission')).body;
  assert.deepEqual([seen.portal.customers[0].total,seen.portal.customers[0].remaining,seen.assignments[0].total],[11500000,10500000,11500000]);
  assert.deepEqual((({ width,height,corner,plcPercent }) => [width,height,corner,plcPercent])(seen.portal.inventory.find(p => p.number === '1')),['25','40','Yes','10']);
  const pay = amount => admin(`/api/bookings/${body.record.id}/payment`,{ amount,date:today,mode:'Cash' });
  assert.equal((await pay('105001')).status,400);
  assert.equal((await pay('100000')).status,200);
  assert.equal((await admin('/api/sales-commission')).body.assignments[0].eligible,false,'development charges are still due');
  const last = await pay('5000');
  assert.equal(JSON.parse(last.body.plotRecord.notes.slice('PLOT_MANAGEMENT:'.length)).paymentStatus,'Fully paid');
  assert.equal((await admin('/api/sales-commission')).body.assignments[0].eligible,true);
});

test('development charges stay optional, reject bad amounts and count in a cancellation',async () => {
  const { admin,book } = await office();
  assert.equal((await book({ plcPercent:'10',developmentCharges:'-5',totalPrice:'1' })).status,400);
  const { body } = await book({ plcPercent:'10',developmentCharges:'',totalPrice:'1' });
  assert.equal(read(body.record).totalPrice,'110000');
  const photo = (await admin('/api/payment-proofs',{ image:'data:image/png;base64,' + png })).body.id;
  const cancelled = await admin(`/api/bookings/${body.record.id}/cancel`,{ date:today,reason:'Request',charge:'0',months:'3',application:photo });
  assert.equal(cancelled.body.record.cancellation.total,110000);
});

test('older bookings keep their total and saved amounts still need the edit password',async () => {
  const { admin,book,details } = await office();
  const { body } = await book();
  assert.equal(read(body.record).totalPrice,undefined);
  assert.equal((await admin('/api/sales-commission')).body.assignments[0].net,10000000);
  const same = { id:body.record.id,amount:body.record.amount,salesAssociateId:'' };
  assert.equal((await book({ customerId:read(body.record).customerId,remark:'Called' },same)).status,200);
  assert.equal((await book({ customerId:read(body.record).customerId,plcPercent:'10',plcAmount:'10000',developmentCharges:'5000',totalPrice:'115000' },same)).status,423);
  assert.equal(details.basicPrice,'100000');
});
