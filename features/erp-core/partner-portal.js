const randomUUID = () => globalThis.crypto.randomUUID();
import config from '../sales-commission/partner-portal.json' with { type: 'json' };
const sections = Object.keys(config.sections);
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const text = (value, max = 500) => {
  if (value != null && typeof value !== 'string' && typeof value !== 'number') fail('Invalid field value.');
  const result = String(value ?? '').trim();
  if (result.length > max) fail('Field exceeds its maximum length.');
  return result;
};
const money = value => {
  const str = text(value || '0', 20);
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(str)) fail('Enter a valid non-negative amount.');
  return Math.round(Number(str) * 100);
};
const stamp = () => new Date().toISOString();
const can = (agent, section) => sections.includes(section) && (agent.permissions == null || agent.permissions.includes(section));
const rows = db => db.salesCommission.portalRows || [];
const customerPayments = record => (record?.payments || []).map(p => ({ id: p.id, receiptNo: p.receiptNo, date: p.date, amount: p.amount, mode: p.mode, reference: p.reference }));
const cleanRow = row => { const { file, ...rest } = row; return { ...rest, ...(file ? { fileName: file.name, fileType: file.type } : {}) }; };
function agentFor(db, username, openedByAdmin = false) {
  const agent = db.salesCommission.agents.find(a => a.username === username);
  if (!(agent?.active || agent && openedByAdmin) || !db.users.some(u => u.username === username && u.role === 'Sales Agent')) fail('An active partner account is required.', 403);
  return agent;
}
// The same names Plot Management uses, whatever wording was saved.
function plotStatus(value) {
  const status = String(value || 'Available').toLowerCase();
  return status.includes('cancel') ? 'Cancelled' : status.includes('book') ? 'Booked' : /sold|register/.test(status) ? 'Sold' : status.includes('hold') ? 'Hold' : status.includes('free') ? 'Free' : 'Available';
}
// Until an administrator limits a partner to some projects, every project is open to them, including new ones.
function projectsFor(db, agent) {
  return agent.projects ?? plots(db).filter(p => p.entity === 'project').map(p => p.name);
}
function plots(db) {
  return db.records.filter(r => r.module === 'plot-management').map(r => {
    let p;
    try { p = JSON.parse(r.notes?.slice('PLOT_MANAGEMENT:'.length)); } catch { p = {}; }
    if (!r.notes?.startsWith('PLOT_MANAGEMENT:')) p = { entity: 'plot', project: r.contact, block: r.reference, number: r.title, status: r.status };
    // Inventory responses deliberately contain no buyer, bank or internal document fields.
    const keys = ['entity','name','project','block','number','status','area','length','width','height','corner','plc','plcPercent','plcAmount','facing','roadWidth','rate','saleValue','developmentCharges','location','amenities','rera','approval','paymentPlans'];
    if (p.entity === 'plot') p.status = plotStatus(p.status || r.status);
    return { id: r.id, ...Object.fromEntries(keys.filter(k => p[k] != null).map(k => [k, p[k]])) };
  });
}
function visible(db, agent, row) {
  if (!can(agent, row.section) && !(row.section === 'leads' && can(agent, 'followups'))) return false;
  if (row.section === 'notifications') return row.status === 'Published' && (!row.agentId || row.agentId === agent.id) && (!row.project || projectsFor(db, agent).includes(row.project));
  return row.agentId === agent.id;
}
function reminders(db, agent) {
  if (!can(agent, 'notifications')) return [];
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Kolkata' }).format(new Date());
  const result = [];
  const add = (id, name, notes, createdAt) => result.push({ id:'notice:' + id, section:'notifications', agentId:agent.id, name, notes, createdAt, status:'Published' });
  for (const row of rows(db)) if (row.agentId === agent.id && row.due && row.due.slice(0,10) <= today) {
    if (row.section === 'leads' && (can(agent,'leads') || can(agent,'followups')) && !['Converted','Lost'].includes(row.status)) add(row.id + ':' + row.due, 'Follow-up due: ' + row.name, row.notes || 'Review the lead and schedule your next conversation.', row.due);
    if (row.section === 'visits' && can(agent,'visits') && ['Upcoming','Rescheduled'].includes(row.status)) add(row.id + ':' + row.due, 'Site visit: ' + row.name, row.project + ' · ' + row.due, row.due);
  }
  for (const task of db.salesCommission.tasks || []) if (task.agentId === agent.id && task.status !== 'Done' && task.due && task.due <= today) add(task.id, 'Task due: ' + task.title, task.details || '', task.createdAt);
  if (can(agent,'earnings') || can(agent,'wallet')) {
    for (const payment of db.salesCommission.payments) if (payment.agentId === agent.id) add(payment.id, payment.amount < 0 ? 'Commission payment reversed' : 'Commission payment received', '₹' + (Math.abs(payment.netAmount ?? payment.amount) / 100).toLocaleString('en-IN') + ' · ' + [payment.project, payment.plotNumber && 'Plot ' + payment.plotNumber].filter(Boolean).join(' / ') + (payment.reference ? ' · Reference: ' + payment.reference : ''), payment.at || payment.date);
  }
  return result;
}
// A booking request follows its plot: once the admin registers it for this partner the request is
// Registered, and if the plot goes to someone else the partner is told.
function followPlot(row, inventory, allAssignments) {
  if (row.section !== 'bookings' || !['Pending','Under Verification'].includes(row.status)) return row;
  const plot = inventory.get(row.plotId);
  const sale = plot && allAssignments.find(s => s.project === plot.project && (s.block || '') === (plot.block || '') && String(s.plotNumber) === String(plot.number) && !['Cancelled','Rejected'].includes(s.status) && s.saleStatus !== 'Cancelled');
  if (sale?.agentId === row.agentId) return { ...row, status:'Registered', bookingId: row.bookingId || sale.bookingId };
  if (!plot || ['Booked','Sold','Hold'].includes(plot.status)) return { ...row, response: row.response || (plot ? 'This plot is now ' + plot.status.toLowerCase() + ' in Plot Management.' : 'This plot is no longer in Plot Management.') };
  return row;
}
function view(db, session, admin, assignments = [], allAssignments = assignments) {
  const agent = admin ? null : agentFor(db, session.username, session.openedByAdmin);
  const allPlots = plots(db), projects = agent ? projectsFor(db, agent) : [];
  const plotById = new Map(allPlots.map(p => [p.id, p]));
  const inventory = allPlots.filter(p => admin || (can(agent, 'projects') || can(agent, 'bookings')) && projects.includes(p.entity === 'project' ? p.name : p.project));
  const safeAgents = db.salesCommission.agents;
  const teamIds = new Set(agent ? [agent.id] : safeAgents.map(a => a.id));
  for (let i = 0; i < safeAgents.length; i++) for (const a of safeAgents) if (teamIds.has(a.sponsorId)) teamIds.add(a.id);
  const manager = safeAgents.find(a => a.id === agent?.sponsorId);
  const publicProfile = a => ({ id: a.id, name: a.name, joined: a.joined, designation: a.designation, sponsorId: a.sponsorId || '', active: a.active });
  return {
    permissions: agent?.permissions ?? sections,
    profile: agent ? { ...publicProfile(agent), username: agent.username, mobile: agent.mobile, email: agent.email, address: agent.address, projects, level: agent.level || '', kyc: agent.kyc || 'Pending', photograph: agent.photograph || '', bankName: agent.bankName || '', bankNumber: agent.bankNumber ? '••••' + agent.bankNumber.slice(-4) : '', ifsc: agent.ifsc || '', holder: agent.holder || '' } : null,
    manager: manager ? { name: manager.name, mobile: manager.mobile, email: manager.email } : null,
    inventory,
    customers: admin || can(agent, 'customers') || can(agent, 'emi') ? assignments.map(sale => {
      const record = db.records.find(r => r.id === sale.bookingId && r.module === 'registration');
      let b = {};
      try { b = JSON.parse(record?.notes?.slice('REGISTRATION_FORM:'.length)); } catch {}
      const cancelled = record?.cancellation;
      if (cancelled || sale.saleStatus === 'Cancelled') return { id: record?.id || sale.id, name: sale.customer, contact: sale.customerContact, project: sale.project, block: sale.block, plot: sale.plotNumber, status: 'Cancelled',
        total: cancelled ? Math.round(cancelled.total * 100) : sale.net, received: cancelled ? Math.round(cancelled.paid * 100) : sale.received, remaining: 0, bookingDate: b.bookingDate || '', cancelledOn: cancelled?.date || '', payments: customerPayments(record) };
      return { id: record?.id || sale.id, name: sale.customer, contact: sale.customerContact, project: sale.project, block: sale.block, plot: sale.plotNumber, status: record?.status || sale.saleStatus,
        total: sale.net + (sale.developmentCharges || 0), received: sale.received, remaining: sale.outstanding, bookingAmount: b.bookingAmount || '0', bookingDate: b.bookingDate || '', emiMonths: b.emiMonths || '',
        payments: customerPayments(record) };
    }) : [],
    // Rows of a section that was taken out stay saved but are not sent.
    rows: [...rows(db).filter(r => sections.includes(r.section) && (admin || visible(db, agent, r))).map(r => cleanRow(followPlot(r, plotById, allAssignments))), ...(admin ? [] : reminders(db,agent))],
    teamBusiness: admin || can(agent,'team') ? allAssignments.filter(s => teamIds.has(s.agentId) && s.agentId !== agent?.id && s.saleStatus === 'Sold' && !['Cancelled','Rejected'].includes(s.status)).map(s => ({ agentId:s.agentId, date:s.soldDate, total:s.net })) : [],
    team: admin || can(agent, 'team') ? safeAgents.filter(a => teamIds.has(a.id)).map(publicProfile) : [],
    ...(admin ? { legacyAccounts: db.users.filter(u => u.role === 'Partner').map(u => ({ username: u.username, name: u.name })), controls: safeAgents.map(a => ({ ...publicProfile(a), projects: projectsFor(db, a), permissions: a.permissions ?? sections, level: a.level || '', kyc: a.kyc || 'Pending' })) } : {}),
    read: agent ? db.salesCommission.portalRead?.[agent.id] || [] : [],
  };
}
function audit(db, session, action, id, before, after) {
  db.salesCommission.audit.unshift({ id: randomUUID(), at: stamp(), by: session.username, action, entity: 'partner-portal', entityId: id, before, after });
}
function fileValue(value) {
  if (!value || typeof value !== 'object') fail('Choose a document.');
  const name = text(value.name, 160), type = text(value.type, 60), data = text(value.data, 2800000);
  if (!['application/pdf', 'image/jpeg', 'image/png'].includes(type) || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) fail('Choose a PDF, JPG or PNG.');
  let bytes;
  try { bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0)); } catch { fail('Invalid document encoding.'); }
  const valid = type === 'application/pdf' ? new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-' : type === 'image/png' ? [137,80,78,71,13,10,26,10].every((value,index) => bytes[index] === value) : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!valid || bytes.length > 2097152) fail('Invalid document or document larger than 2 MB.');
  return { name, type, data };
}
function apply(db, input, session, admin) {
  const data = db.salesCommission;
  const agent = admin ? null : agentFor(db, session.username);
  data.portalRows ??= [];
  if (input.action === 'portal-photo') {
    if (admin || !can(agent, 'profile')) fail('Profile access required.', 403);
    const photo = fileValue(input.file);
    if (!photo.type.startsWith('image/')) fail('Choose a JPG or PNG photograph.');
    agent.photograph = 'data:' + photo.type + ';base64,' + photo.data;
    audit(db, session, 'Partner photograph updated', agent.id, null, null);
    return {};
  }
  if (input.action === 'portal-control') {
    if (!admin) fail('Administrator access required.', 403);
    const target = data.agents.find(a => a.id === input.agentId);
    if (!target) fail('Partner not found.', 404);
    if (!Array.isArray(input.permissions) || input.permissions.some(p => !sections.includes(p)) || !Array.isArray(input.projects) || input.projects.some(p => typeof p !== 'string' || !plots(db).some(r => r.entity === 'project' && r.name === p))) fail('Select valid permissions and projects.');
    const sponsorId = text(input.sponsorId, 80);
    validateSponsor(data.agents, target.id, sponsorId);
    if (!['Pending', 'Verified', 'Rejected'].includes(input.kyc)) fail('Choose a valid KYC status.');
    const everyProject = [...new Set(plots(db).filter(p => p.entity === 'project').map(p => p.name))];
    const chosen = [...new Set(input.projects)];
    const before = { permissions: target.permissions, projects: target.projects, sponsorId: target.sponsorId, kyc: target.kyc, level: target.level };
    Object.assign(target, { permissions: [...new Set(input.permissions)], projects: everyProject.length === chosen.length ? null : chosen, sponsorId, kyc: input.kyc, level: text(input.level, 60) });
    audit(db, session, 'Partner access updated', target.id, before, { permissions: target.permissions, projects: target.projects ?? 'All projects', sponsorId, kyc: target.kyc, level: target.level });
    return {};
  }
  if (input.action === 'portal-file') {
    const row = rows(db).find(r => r.id === input.id && (admin || visible(db, agent, r)));
    if (!row?.file) fail('Document not found.', 404);
    return { file: row.file };
  }
  if (input.action === 'portal-read') {
    if (admin || !can(agent, 'notifications')) fail('Notification access required.', 403);
    const row = [...rows(db),...reminders(db,agent)].find(r => r.id === input.id && r.section === 'notifications' && visible(db, agent, r));
    if (!row) fail('Notification not found.', 404);
    data.portalRead ??= {};
    data.portalRead[agent.id] = [...new Set([...(data.portalRead[agent.id] || []), row.id])];
    return {};
  }
  if (input.action === 'portal-review') {
    if (!admin) fail('Administrator access required.', 403);
    const row = rows(db).find(r => r.id === input.id);
    if (!row) fail('Record not found.', 404);
    const statuses = config.forms[row.section]?.statuses || [];
    if (!statuses.includes(input.status)) fail('Invalid review status.');
    if (row.section === 'bookings' && input.status === 'Registered') {
      const booking = db.records.find(r => r.id === input.bookingId && r.module === 'registration' && !r.cancellation);
      let b = {};
      try { b = JSON.parse(booking?.notes?.slice('REGISTRATION_FORM:'.length)); } catch {}
      if (!booking || b.project !== row.project || String(b.plotNumber) !== String(row.plotNumber) || String(b.block || '') !== String(row.block || '')) fail('Link a saved Registration record for this exact plot.');
      if (!data.assignments.some(a => a.sourceKey === 'booking:' + booking.id && a.agentId === row.agentId)) fail('Assign this registration to the requesting partner in Partner Management first.');
      if (rows(db).some(r => r.id !== row.id && r.section === 'bookings' && r.bookingId === booking.id)) fail('This registration is already linked.', 409);
      row.bookingId = booking.id;
    }
    const before = { status: row.status, response: row.response };
    row.status = input.status;
    row.response = text(input.response, 2000);
    row.updatedAt = stamp();
    audit(db, session, 'Partner request reviewed', row.id, before, { status: row.status, response: row.response });
    return {};
  }
  if (input.action !== 'portal-save') fail('Unknown partner action.', 404);
  const section = text(input.section, 40), def = Object.hasOwn(config.forms, section) ? config.forms[section] : null;
  if (!def || (!admin && (def.adminOnly || !can(agent, section)))) fail('You do not have permission for this section.', 403);
  const previous = input.id ? rows(db).find(r => r.id === input.id && r.section === section && (admin || r.agentId === agent.id)) : null;
  if (input.id && !previous) fail('Record not found.', 404);
  if (!admin && previous && !['leads', 'visits'].includes(section)) fail('Submitted requests are managed by the administrator.', 403);
  const target = admin ? data.agents.find(a => a.id === input.agentId) : agent;
  if (!target && section !== 'notifications') fail('Select a partner.');
  const result = { id: previous?.id || randomUUID(), section, agentId: target?.id || '', createdAt: previous?.createdAt || stamp(), updatedAt: stamp() };
  for (const [key, label, type, required, options] of def.fields) {
    if (key === 'file') { result.file = input.file ? fileValue(input.file) : previous?.file; if (required && !result.file) fail('Choose a document.'); continue; }
    const value = text(input[key], type === 'textarea' ? 2000 : 200);
    if (required && !value) fail(label + ' is required.');
    if (type === 'number') result[key] = money(value);
    else {
      if (value && type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)))) fail('Enter a valid date.');
      if (value && type === 'datetime-local' && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)))) fail('Enter a valid date and time.');
      if (value && type === 'choice' && !options.includes(value)) fail('Choose ' + label.toLowerCase() + ' from the list.');
      if (value && type === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) fail('Enter a valid month.');
      if (value && type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail('Enter a valid email.');
      if (value && type === 'tel' && !/^\+?[\d ()-]{7,24}$/.test(value)) fail('Enter a valid mobile number.');
      result[key] = value;
    }
  }
  result.status = ['leads','visits'].includes(section) ? text(input.status || def.statuses[0], 60) : previous?.status || def.statuses[0];
  if (!def.statuses.includes(result.status)) fail('Choose a valid status.');
  if (result.project && !admin && !projectsFor(db, agent).includes(result.project)) fail('This project is not assigned to you.', 403);
  if (section === 'leads') {
    const mobile = result.mobile.replace(/\D/g, '');
    if (rows(db).some(r => r.section === 'leads' && r.id !== result.id && r.mobile.replace(/\D/g, '') === mobile)) fail('This mobile already has a lead. Contact your administrator to review ownership.', 409);
    result.history = [...(previous?.history || []), { at: stamp(), by: session.username, status: result.status, notes: result.notes }];
    // Ownership changes are only available to administrators through this same form.
  }
  if (section === 'bookings') {
    if (/^install/i.test(result.plan)) { if (!result.emiDuration) fail('Choose the EMI duration.'); } else result.emiDuration = '';
    const plot = plots(db).find(p => p.id === result.plotId && p.entity === 'plot');
    if (!plot || !admin && !projectsFor(db, agent).includes(plot.project)) fail('Plot not found.', 404);
    if (plot.status !== 'Available' || rows(db).some(r => r.section === 'bookings' && r.plotId === plot.id && r.id !== result.id && !['Rejected','Registered'].includes(r.status))) fail('This plot is no longer available for a booking request.', 409);
    Object.assign(result, { project: plot.project, block: plot.block || '', plotNumber: plot.number, price: money(plot.saleValue || '0') });
    if (!result.price) fail('Ask the administrator to set a plot price first.');
    if (result.bookingAmount > result.price || result.discount > result.price) fail('Booking amount or discount exceeds the saved plot price.');
  }
  if (section === 'visits' && !plots(db).some(p => p.entity === 'project' && p.name === result.project)) fail('Select a saved project.');
  result.response = previous?.response || '';
  if (previous) data.portalRows[data.portalRows.indexOf(previous)] = result;
  else data.portalRows.unshift(result);
  audit(db, session, previous ? 'Partner record updated' : 'Partner record created', result.id, previous ? cleanRow(previous) : null, cleanRow(result));
  return { id: result.id };
}
// Requests that still wait for the administrator, with what the Registration form needs.
function pendingBookings(db) {
  const data = db.salesCommission;
  if (!data?.portalRows) return [];
  const byId = new Map(plots(db).map(p => [p.id, p]));
  const detailsOf = record => { try { return JSON.parse(record.notes.slice('REGISTRATION_FORM:'.length)); } catch { return {}; } };
  const bookedFor = row => db.records.some(record => {
    if (record.module !== 'registration' || record.cancellation) return false;
    const b = detailsOf(record);
    return b.project === row.project && (b.block || '') === (row.block || '') && String(b.plotNumber) === String(row.plotNumber) &&
      (data.assignments || []).some(a => a.sourceKey === 'booking:' + record.id && a.agentId === row.agentId);
  });
  return rows(db).filter(row => row.section === 'bookings' && ['Pending','Under Verification'].includes(row.status) && !bookedFor(row)).map(row => {
    const plot = byId.get(row.plotId);
    return { ...cleanRow(row), agentName: data.agents.find(a => a.id === row.agentId)?.name || row.agentId,
      unavailable: !plot ? 'This plot is no longer in Plot Management.' : plot.status !== 'Available' ? 'This plot is now ' + plot.status.toLowerCase() + '. Reject the request with a reason.' : '' };
  });
}
// The administrator saved the Registration form that a request had filled in.
function completeBooking(db, requestId, record, session) {
  const data = db.salesCommission;
  const row = requestId && rows(db).find(r => r.id === requestId && r.section === 'bookings' && ['Pending','Under Verification'].includes(r.status));
  if (!row || !data.assignments.some(a => a.sourceKey === 'booking:' + record.id && a.agentId === row.agentId)) return;
  const before = { status: row.status };
  const b = JSON.parse(record.notes.slice('REGISTRATION_FORM:'.length));
  const samePlot = b.project === row.project && (b.block || '') === (row.block || '') && String(b.plotNumber) === String(row.plotNumber);
  Object.assign(row, { status: 'Registered', bookingId: record.id, updatedAt: stamp(), ...(samePlot ? {} : { response: 'Booked on ' + [b.project, b.block, 'Plot ' + b.plotNumber].filter(Boolean).join(' / ') + ' instead.' }) });
  audit(db, session, 'Partner request reviewed', row.id, before, { status: row.status, response: row.response });
}
function validateSponsor(agents, agentId, sponsorId) {
  let cursor = sponsorId;
  const visited = new Set([agentId]);
  while (cursor) {
    if (visited.has(cursor)) fail('A sponsor relationship cannot contain a cycle.', 409);
    visited.add(cursor);
    const sponsor = agents.find(agent => agent.id === cursor);
    if (!sponsor) fail('Sponsor not found.');
    cursor = sponsor.sponsorId;
  }
}

export default { view, apply, sections, can, pendingBookings, completeBooking, validateSponsor, fileValue };
