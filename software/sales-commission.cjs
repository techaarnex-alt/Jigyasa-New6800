const { randomUUID, randomBytes } = require("node:crypto");
const { routeRegistrationCommission } = require("./registration.cjs");
const vault = require("./password-vault.cjs");
const { hasAmountGrant, consumeAmountGrant, lockedMessage } = require("./amount-edit.cjs");
const { motivation } = require("./motivations.cjs");

const role = "Sales Agent";
const methods = ["Cash", "UPI", "Bank Transfer", "Cheque", "NEFT / RTGS", "Other"];
const policies = ["booking", "sale", "full-payment", "proportional"];
const designations = ["Sales Partner", "Broker", "Channel Partner"];
const associateDesignation = designation =>
  designation === "Sales Agent" || designation === "Sales Associate" || designation === "Employee" ? designations[0] : designation;
const own = (object, key) => Object.hasOwn(object, key) ? object[key] : undefined;
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const trim = value => String(value ?? "").trim();
const now = () => new Date().toISOString();
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone:"Asia/Kolkata" }).format(new Date());
const eligibleAmount = (amount, rate) => Number((BigInt(amount) * BigInt(rate) + 5000n) / 10000n);

function date(value, label) {
  const text = trim(value);
  const parsed = new Date(text);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(+parsed) || parsed.toISOString().slice(0,10) !== text) fail(label + " must be a valid date.");
  return text;
}

function field(value, label, length, required = false) {
  const text = trim(value);
  if (required && !text) fail(label + " is required.");
  if (text.length > length) fail(label + " is too long.");
  return text;
}

function decimal(value, label, limit = 99999999999999) {
  const text = trim(value);
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(text)) fail(label + " must be non-negative with up to two decimal places.");
  const [integer, fraction = ""] = text.split(".");
  const result = Number(integer) * 100 + Number(fraction.padEnd(2,"0"));
  if (result > limit) fail(label + " exceeds the allowed maximum.");
  return result;
}

function savedMoney(value) {
  const match = trim(value).replace(/[₹,\s]/g,"").match(/^\d{1,12}(?:\.\d{1,2})?$/);
  return match ? decimal(match[0], "Amount") : 0;
}

function details(record, prefix) {
  if (!record?.notes?.startsWith(prefix)) return {};
  try { return JSON.parse(record.notes.slice(prefix.length)) || {}; } catch { return {}; }
}

function store(data) {
  return data.salesCommission ??= { agents:[], assignments:[], payments:[], audit:[], settings:{ defaultRate:0, projects:{}, policy:"sale" }, nextAgent:1 };
}

function inventory(records) {
  const coord = data => JSON.stringify([trim(data.project).toLowerCase(),trim(data.block).toLowerCase(),trim(data.plotNumber || data.number).toLowerCase()]);
  const plots = records.filter(item => item.module === "plot-management").map(record => ({
    record, data:record.notes?.startsWith("PLOT_MANAGEMENT:") ? details(record,"PLOT_MANAGEMENT:") :
      { entity:"plot", project:record.contact, block:record.reference, number:record.title, status:record.status }
  }))
    .filter(({data}) => data.entity === "plot");
  const bookingById = new Map(records.filter(record => record.module === "registration").map(record => [record.id,record]));
  const plotted = new Map(plots.map(plot => [coord(plot.data),plot]));
  const linked = new Set();
  const sources = new Map();
  function add(record, plot, booking = {}) {
    const p = plot?.data || {};
    const plotNumber = trim(booking.plotNumber || p.number || plot?.record.title);
    const project = trim(booking.project || p.project);
    if (!project || !plotNumber) return;
    const bookingId = record?.id || trim(p.registrationId);
    const rawStatus = [p.status, plot?.record.status, record?.status].map(trim);
    const cancelled = rawStatus.some(status => /cancel/i.test(status));
    const sold = rawStatus.some(status => /^(sold|registered|confirmed|sale confirmed)$/i.test(status));
    const booked = rawStatus.some(status => /^booked$/i.test(status));
    if (!cancelled && !sold && !booked) return;
    const key = bookingId ? "booking:" + bookingId : "plot:" + plot.record.id;
    const received = savedMoney(p.amountReceived || p.bookingAmount || booking.amountReceived || booking.bookingAmount);
    const registrationTotal = savedMoney(booking.basicPrice || p.saleValue);
    const total = booking.commissionSource === "sales" ? registrationTotal : savedMoney(p.saleValue || booking.basicPrice);
    const block = trim(booking.block || p.block);
    sources.set(key, { key, bookingId, registeredBooking:Boolean(record), registrationTotal, plotId:plot?.record.id || "", plotKey:coord({ project,block,plotNumber }), project, block, plotNumber, area:trim(p.area),
      customer:trim(booking.name || p.buyerName || record?.title),
      customerContact:[trim(booking.mobile || p.buyerMobile),trim(booking.email)].filter(Boolean).join(" · "),
      bookedDate:trim(booking.bookingDate || p.bookingDate || record?.createdAt?.slice(0,10)),
      soldDate:sold ? trim(p.saleDate || booking.saleDate || plot?.record.updatedAt?.slice(0,10) || record?.updatedAt?.slice(0,10)) : "",
      total, received, saleStatus:cancelled ? "Cancelled" : sold ? "Sold" : "Booked" });
  }
  for (const record of bookingById.values()) {
    const booking = details(record,"REGISTRATION_FORM:");
    const plot = plotted.get(coord(booking));
    // A sold/paid plot can only supply its current booking's details.
    // A cancelled booking has released its plot.
    const match = plot && !record.cancellation && (!plot.data.registrationId || plot.data.registrationId === record.id) ? plot : null;
    if (match) linked.add(match.record.id);
    add(record, match, booking);
  }
  for (const plot of plots) if (!linked.has(plot.record.id)) add(null, plot);
  return sources;
}

function assignmentSource(assignment, sources) {
  const source = sources.get(assignment.sourceKey);
  if (source) {
    if (assignment.sourceKey.startsWith("plot:") && assignment.source.customer && source.customer &&
      assignment.source.customer.toLowerCase() !== source.customer.toLowerCase()) return null;
    return source;
  }
  if (assignment.sourceKey.startsWith("plot:") && assignment.source.plotId) {
    const matches = [...sources.values()].filter(item => item.plotId === assignment.source.plotId && item.saleStatus !== "Cancelled" &&
      ((item.customer && item.customer.toLowerCase() === assignment.source.customer.toLowerCase()) ||
        (!assignment.source.customer && item.bookedDate && item.bookedDate === assignment.source.bookedDate)));
    if (matches.length === 1) return matches[0];
  }
  return null;
}

function rateFor(assignment, source, data) {
  const agent = data.agents.find(item => item.id === assignment.agentId);
  if (assignment.override != null) return { rate:assignment.override, basis:"Sale override" };
  if (agent?.rate != null) return { rate:agent.rate, basis:"Partner rate" };
  const projectRate = own(data.settings.projects, source.project.toLowerCase());
  if (projectRate != null) return { rate:projectRate, basis:"Project rate" };
  return { rate:data.settings.defaultRate, basis:"Global default" };
}

function settlement(data, assignment, sources, paymentRows) {
  const live = assignmentSource(assignment,sources);
  const source = live || { ...assignment.source, saleStatus:"Unavailable" };
  const agent = data.agents.find(item => item.id === assignment.agentId);
  const discount = assignment.discount;
  const net = Math.max(0,source.total - discount - assignment.refund);
  const received = Math.max(0,source.received - assignment.refund);
  const chosen = assignment.approval || rateFor(assignment, source, data);
  const policy = assignment.approval?.policy || data.settings.policy;
  const cancelled = assignment.state === "Cancelled" || source.saleStatus === "Cancelled" || !live;
  const currentValue = eligibleAmount(net,chosen.rate);
  const earned = assignment.approval?.amount ?? currentValue;
  const adjusted = Math.min(earned,currentValue);
  const paid = paymentRows.reduce((sum, item) => sum + item.amount,0);
  const eligible = !cancelled && (policy === "booking" || (policy === "sale" && source.saleStatus === "Sold") ||
    (policy === "full-payment" && net > 0 && received >= net) || (policy === "proportional" && received > 0));
  const base = policy === "proportional" ? Math.min(net,received) : net;
  const cap = eligible ? Math.min(earned,eligibleAmount(base,chosen.rate)) : 0;
  const pending = cancelled || assignment.state === "Rejected" ? 0 : Math.max(0,adjusted-paid);
  const payable = assignment.approval && assignment.state === "Approved" ? Math.max(0,cap-paid) : 0;
  const status = cancelled ? "Cancelled" : assignment.state !== "Approved" ? assignment.state :
    paid >= adjusted && adjusted > 0 ? "Fully Paid" : paid > 0 ? "Partially Paid" : "Approved";
  return { ...assignment, ...source, source, soldDate:source.saleStatus === "Sold" ? assignment.approval?.soldDate || source.soldDate : "",
    agentName:agent?.name || "", net, received, outstanding:Math.max(0,net-received),
    rate:chosen.rate, basis:chosen.basis, policy, eligible, earned, paid, pending, payable,
    recovery:Math.max(0,paid-cap), status, reason:assignment.reason || "" };
}

function audit(data, session, action, entity, entityId, before, after) {
  data.audit.unshift({ id:randomUUID(), at:now(), by:session.username, action, entity, entityId, before, after });
}

function find(items, id, label) {
  return items.find(item => item.id === id) || fail(label + " was not found.",404);
}

function publicAgent(agent, users, admin) {
  const user = users.find(account => account.username === agent.username && account.role === role);
  const { bankNumber, bankName, holder, ifsc, upi, secret, ...profile } = agent;
  return { ...profile, designation:associateDesignation(profile.designation),
    ...(admin ? { bankNumber, bankName, holder, ifsc, upi } : {}),
    accountCreated:user?.createdAt || "", lastLogin:user?.lastLogin || "", mustChangePassword:Boolean(user?.salesMustChange) };
}

function publicView(db, session, admin, sources) {
  const data = store(db);
  const agents = admin ? data.agents : data.agents.filter(agent => agent.username === session.username);
  const allowed = new Set(agents.map(agent => agent.id));
  const paymentsByAssignment = new Map();
  for (const payment of data.payments) {
    if (!paymentsByAssignment.has(payment.assignmentId)) paymentsByAssignment.set(payment.assignmentId,[]);
    paymentsByAssignment.get(payment.assignmentId).push(payment);
  }
  const assignments = data.assignments.filter(item => allowed.has(item.agentId)).map(item =>
    settlement(data, item, sources, paymentsByAssignment.get(item.id) || []));
  const assignedIds = new Set(assignments.map(item => item.id));
  return {
    agents:agents.map(agent => publicAgent(agent,db.users,admin)),
    tasks:(data.tasks || []).filter(task => allowed.has(task.agentId)),
    motivation:motivation(today()),
    assignments,
    payments:data.payments.filter(payment => admin ? assignedIds.has(payment.assignmentId) : allowed.has(payment.agentId)),
    ...(admin ? { settings:data.settings, inventory:[...sources.values()], audit:data.audit.slice(0,250) } : {})
  };
}

function profile(input, last = {}) {
  const designation = associateDesignation(input.designation || last.designation || designations[0]);
  if (!designations.includes(designation)) fail("Select a valid designation.");
  const mobile = field(input.mobile,"Mobile number",24,true);
  if (!/^\+?[\d ()-]{7,24}$/.test(mobile) || mobile.replace(/\D/g,"").length < 7) fail("Enter a valid mobile number.");
  const email = field(input.email,"Email",160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Enter a valid email address.");
  const ifsc = field(input.ifsc,"IFSC",11).toUpperCase();
  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) fail("Enter a valid IFSC.");
  const bankNumber = field(input.bankNumber,"Bank account number",30);
  if (bankNumber && !/^\d+$/.test(bankNumber)) fail("Bank account number must contain digits only.");
  return { name:field(input.name,"Full name",140,true), mobile, email, address:field(input.address,"Address",350),
    joined:date(input.joined,"Joining date"), designation, rate:trim(input.rate) ? decimal(input.rate,"Commission rate",10000) : null,
    bankName:field(input.bankName,"Bank",120), bankNumber, holder:field(input.holder,"Account holder",140), ifsc, upi:field(input.upi,"UPI ID",120) };
}

function tempPassword() { return "Sa9!" + randomBytes(18).toString("base64url"); }

function setTaskStatus(task, status) {
  if (!["Pending","Done"].includes(status)) fail("Choose a valid task status.");
  task.status = status;
  task.completedAt = status === "Done" ? now() : "";
}

function apply(db, input, session, services, amountToken) {
  const data = store(db);
  const action = input?.action;
  if (action === "settings") {
    if (!policies.includes(input.policy)) fail("Choose a valid commission policy.");
    if (!Array.isArray(input.projects) || input.projects.length > 500) fail("Invalid project rates.");
    const projects = Object.create(null);
    for (const row of input.projects) {
      const project = field(row.project,"Project",140,true).toLowerCase();
      if (Object.hasOwn(projects,project)) fail("A project has more than one commission rate.");
      projects[project] = decimal(row.rate,"Project commission rate",10000);
    }
    const before = data.settings;
    data.settings = { defaultRate:decimal(input.defaultRate,"Default commission rate",10000), policy:input.policy, projects };
    audit(data,session,"Settings updated","settings","global",before,data.settings);
    return {};
  }
  if (action === "create-agent") {
    const values = profile(input);
    let id;
    do { id = "SA-" + String(data.nextAgent++).padStart(5,"0"); } while (data.agents.some(agent => agent.id === id));
    const username = (trim(input.username) || id).toLowerCase();
    if (!services.validUsername(username)) fail("Use a valid login ID.");
    if (db.users.some(user => user.username.toLowerCase() === username)) fail("This login ID is already in use.",409);
    const password = input.password ? String(input.password) : tempPassword();
    if (!services.validPassword(password) || password.length > 128) fail("Use 8–128 characters with uppercase, lowercase and a number.");
    const agent = { ...values, id, username, active:true, createdAt:now(), secret:vault.seal(password) };
    db.users.push({ ...services.createUser({ username, name:agent.name, password, role }), salesMustChange:true });
    data.agents.unshift(agent);
    audit(data,session,"Partner created","agent",id,null,{ username, rate:agent.rate });
    return { credential:{ username, password } };
  }
  if (["edit-agent","agent-active","reset-agent"].includes(action)) {
    const agent = find(data.agents,input.id,"Partner");
    const user = db.users.find(account => account.username === agent.username && account.role === role);
    if (!user) fail("This partner’s login account is unavailable.",409);
    if (action === "edit-agent") {
      const before = agent.rate;
      Object.assign(agent, profile(input,agent));
      user.name = agent.name;
      audit(data,session,"Partner edited","agent",agent.id,{ rate:before },{ rate:agent.rate });
      return {};
    }
    if (action === "agent-active") {
      const before = agent.active;
      agent.active = input.active === true;
      audit(data,session,"Account status changed","agent",agent.id,{ active:before },{ active:agent.active });
      return { revoke:user.username };
    }
    const password = input.password ? String(input.password) : tempPassword();
    if (!services.validPassword(password) || password.length > 128) fail("Use 8–128 characters with uppercase, lowercase and a number.");
    const credentials = services.createUser({ username:user.username, name:user.name, password, role });
    Object.assign(user,{ salt:credentials.salt, passwordHash:credentials.passwordHash, salesMustChange:true });
    agent.secret = vault.seal(password);
    audit(data,session,"Password reset","agent",agent.id,null,null);
    return { credential:{ username:user.username, password }, revoke:user.username };
  }
  if (action === "reveal-password") {
    const agent = find(data.agents,input.id,"Partner");
    const password = vault.open(agent.secret);
    if (!password) fail("This password was set before viewing was available. Reset it once to see it here.",409);
    audit(data,session,"Password viewed","agent",agent.id,null,null);
    return { credential:{ username:agent.username, password } };
  }
  if (action === "add-task") {
    const chosen = input.agentId === "all" ? data.agents.filter(agent => agent.active) : [find(data.agents,input.agentId,"Partner")];
    if (!chosen.length) fail("There is no active partner to give this task to.");
    const task = { title:field(input.title,"Task",140,true), details:field(input.details,"Details",500),
      due:trim(input.due) ? date(input.due,"Due date") : "" };
    data.tasks ??= [];
    for (const agent of chosen) data.tasks.unshift({ id:randomUUID(), agentId:agent.id, ...task, status:"Pending", createdAt:now(), completedAt:"" });
    audit(data,session,"Task assigned","task",input.agentId,null,task);
    return {};
  }
  if (action === "edit-task") {
    const task = find(data.tasks || [],input.id,"Task");
    Object.assign(task,{ title:field(input.title,"Task",140,true), details:field(input.details,"Details",500),
      due:trim(input.due) ? date(input.due,"Due date") : "" });
    setTaskStatus(task,input.status);
    audit(data,session,"Task edited","task",task.id,null,{ title:task.title, status:task.status });
    return {};
  }
  if (action === "task-status" || action === "delete-task") {
    const task = find(data.tasks || [],input.id,"Task");
    if (action === "delete-task") data.tasks.splice(data.tasks.indexOf(task),1);
    else setTaskStatus(task,input.status);
    audit(data,session,action === "delete-task" ? "Task deleted" : "Task status changed","task",task.id,null,{ status:task.status });
    return {};
  }
  const sources = inventory(db.records);
  if (action === "assignment") {
    const previous = input.id ? find(data.assignments,input.id,"Assignment") : null;
    let source = previous ? assignmentSource(previous,sources) : sources.get(input.sourceKey);
    if (!source || source.saleStatus === "Cancelled") fail("Select an active booking.");
    if (!previous && !source.registeredBooking) fail("Save the booking in Registration before assigning commission.");
    const agent = find(data.agents,input.agentId,"Partner");
    if (!agent.active && agent.id !== previous?.agentId) fail("Select an active partner.");
    const payments = previous ? data.payments.filter(item => item.assignmentId === previous.id) : [];
    if (previous?.approval || payments.reduce((sum,item)=>sum+item.amount,0) > 0) fail("Release approval and settle any payment reversals before changing this assignment.",409);
    const duplicate = data.assignments.some(item => item.id !== previous?.id && (item.sourceKey === source.key ||
      ((source.plotKey === item.source.plotKey || (source.plotId && item.source.plotId === source.plotId)) &&
        assignmentSource(item,sources)?.saleStatus !== "Cancelled" && item.state !== "Cancelled")));
    if (duplicate) fail("This sale or plot already has an active assignment.",409);
    if (!previous) {
      if (!routeRegistrationCommission(db.records,source.bookingId,source.plotId)) fail("The booking or plot details are too long to link.");
      source = { ...source, total:source.registrationTotal };
    }
    const discount = trim(input.discount) ? decimal(input.discount,"Discount") : 0;
    if (discount > source.total) fail("Discount cannot exceed the recorded sale value.");
    const override = trim(input.override) ? decimal(input.override,"Sale override",10000) : null;
    const amountScope = previous && (previous.override !== override || previous.discount !== discount)
      ? `sale:${previous.id}` : "";
    if (amountScope && !hasAmountGrant(session, amountScope, amountToken)) fail(lockedMessage, 423);
    const changed = previous && (previous.agentId !== agent.id || previous.override !== override || previous.discount !== discount);
    const adjustment = field(input.adjustment,"Adjustment reason",500,override != null || discount > 0 || Boolean(changed));
    const next = { id:previous?.id || randomUUID(), sourceKey:previous?.sourceKey || source.key, source, agentId:agent.id,
      discount, override, adjustment, refund:previous?.refund || 0, state:"Pending Approval", reason:"",
      createdAt:previous?.createdAt || now(), updatedAt:now() };
    if (previous) data.assignments[data.assignments.indexOf(previous)] = next;
    else data.assignments.unshift(next);
    audit(data,session,"Assignment saved","assignment",next.id,
      previous ? { agentId:previous.agentId, override:previous.override, discount:previous.discount } : null,
      { agentId:agent.id, override, discount, reason:adjustment });
    return { amountScope };
  }
  const assignment = find(data.assignments,input.id,"Assignment");
  const paymentRows = data.payments.filter(item => item.assignmentId === assignment.id);
  const current = settlement(data,assignment,sources,paymentRows);
  const before = { state:assignment.state, approval:assignment.approval, refund:assignment.refund };
  let amountScope = "";
  if (action === "refund") {
    const refund = decimal(input.amount,"Recorded customer refunds");
    if (refund !== (assignment.refund || 0)) {
      amountScope = `sale:${assignment.id}`;
      if (!hasAmountGrant(session, amountScope, amountToken)) fail(lockedMessage, 423);
    }
    assignment.refund = refund;
    if (assignment.refund > current.source.received) fail("Refunds cannot exceed the recorded customer receipts.");
    assignment.reason = field(input.reason,"Refund reason",500,true);
  } else if (action === "commission-state") {
    const decision = input.decision;
    if (decision === "Approved") {
      if (assignment.state === "Cancelled" || current.status === "Cancelled" || !current.eligible || !current.net) fail("The transaction has not met its commission policy.");
      if (!assignment.approval) assignment.approval = { rate:current.rate, basis:current.basis, amount:current.earned, policy:current.policy,
        soldDate:current.soldDate, at:now(), by:session.username };
      assignment.reason = "";
    } else {
      if (!["On Hold","Rejected","Cancelled","Pending Approval"].includes(decision)) fail("Choose a valid commission decision.");
      assignment.reason = field(input.reason,"Reason",500,true);
      if (["Rejected","Cancelled","Pending Approval"].includes(decision) && current.paid > 0) fail("Reverse the recorded payments before changing to this status.",409);
      if (decision === "Pending Approval") delete assignment.approval;
    }
    assignment.state = decision;
  } else if (["payment","reverse-payment"].includes(action)) {
    const requestId = field(input.requestId,"Payment request ID",80,true);
    const existing = data.payments.find(item => item.requestId === requestId);
    if (existing) {
      if (existing.assignmentId !== assignment.id || existing.action !== action) fail("This payment request ID was already used.",409);
      if (action === "payment" && (existing.amount !== decimal(input.amount,"Payment amount") || existing.method !== input.method ||
        existing.reference !== trim(input.reference) || existing.date !== input.date)) fail("This payment request ID was already used for a different payment.",409);
      if (action === "reverse-payment" && existing.reversalOf !== input.paymentId) fail("This payment request ID was already used for another reversal.",409);
      return { payment:existing };
    }
    const document = { id:randomUUID(), requestId, action, assignmentId:assignment.id, agentId:assignment.agentId,
      project:current.project, plotNumber:current.plotNumber, by:session.username, at:now() };
    if (action === "payment") {
      const amount = decimal(input.amount,"Payment amount");
      if (!amount || amount > current.payable) fail("Payment exceeds the commission currently payable.",409);
      if (!methods.includes(input.method)) fail("Choose a valid payment method.");
      const reference = field(input.reference,"Payment reference",140,input.method !== "Cash" && input.method !== "Other");
      if (reference && data.payments.some(item => item.amount > 0 && item.method === input.method && item.reference.toLowerCase() === reference.toLowerCase())) {
        fail("This payment reference was already recorded.",409);
      }
      Object.assign(document,{ amount, method:input.method, reference, date:date(input.date,"Payment date"), notes:field(input.notes,"Notes",500) });
    } else {
      const original = find(paymentRows,input.paymentId,"Payment");
      if (original.amount <= 0 || paymentRows.some(item => item.reversalOf === original.id)) fail("This payment cannot be reversed again.",409);
      Object.assign(document,{ amount:-original.amount, method:original.method, reference:original.reference,
        reversalOf:original.id, date:today(), notes:field(input.reason,"Reversal reason",500,true) });
    }
    data.payments.unshift(document);
    audit(data,session,action === "payment" ? "Commission payment recorded" : "Commission payment reversed","payment",document.id,null,document);
    return { payment:document };
  } else fail("This sales action is not available.",404);
  assignment.updatedAt = now();
  audit(data,session,action === "refund" ? "Customer refund recorded in commission ledger" : "Commission decision",
    "assignment",assignment.id,before,{ state:assignment.state, approval:assignment.approval, refund:assignment.refund, reason:assignment.reason });
  return { amountScope };
}

async function handleSales(request,response,session,services) {
  const admin = services.isAdmin(session);
  if (!admin && session.role !== role) return services.send(response,403,{ error:"Sales and commission access is restricted." });
  if (request.method === "GET") {
    const db = await services.readDatabase();
    if (!admin) {
      const agent = store(db).agents.find(item => item.username === session.username);
      const user = db.users.find(account => account.username === session.username && account.role === role);
      if (!agent?.active || !user || user.salesMustChange) return services.send(response,403,{ error:"An active account with a changed password is required." });
    }
    return services.send(response,200,publicView(db,session,admin,inventory(db.records)));
  }
  const denied = "Only an administrator can change sales or commission records.";
  if (request.method !== "POST") return services.send(response,403,{ error:denied });
  const input = await services.readBody(request);
  // The one change an associate may make: marking their own task done or pending.
  if (!admin && input?.action !== "task-status") return services.send(response,403,{ error:denied });
  return services.serializeDatabaseMutation(async () => {
    const db = await services.readDatabase();
    try {
      let outcome;
      if (admin) outcome = apply(db,input,session,services,request.headers["x-amount-edit-token"]);
      else {
        const data = store(db);
        const agent = data.agents.find(item => item.username === session.username);
        const user = db.users.find(account => account.username === session.username && account.role === role);
        if (!agent?.active || !user || user.salesMustChange) fail("An active account with a changed password is required.",403);
        const task = (data.tasks || []).find(item => item.id === input.id && item.agentId === agent.id);
        if (!task) fail("Task was not found.",404);
        setTaskStatus(task,input.status);
        audit(data,session,"Task status changed","task",task.id,null,{ status:task.status });
        outcome = {};
      }
      const { revoke, amountScope, ...result } = outcome;
      await services.writeDatabase(db);
      if (amountScope) consumeAmountGrant(session, amountScope);
      if (revoke) services.revoke(revoke);
      return services.send(response,200,result);
    } catch (error) {
      if (!error.status) throw error;
      return services.send(response,error.status,{ error:error.message });
    }
  });
}

function bookingAssignment(data, sources, bookingId) {
  const key = "booking:" + bookingId;
  return data?.assignments.find(item =>
    item.sourceKey === key || assignmentSource(item, sources)?.key === key);
}

function registrationSalesOptions(db, bookingId) {
  const data = db.salesCommission;
  const assignment = data && bookingId ? bookingAssignment(data, inventory(db.records), bookingId) : null;
  const agents = (data?.agents || []).filter(agent => agent.active).map(({ id, name }) => ({ id, name }));
  const assigned = assignment && data.agents.find(agent => agent.id === assignment.agentId);
  return { agents, assigned: assigned ? { id:assigned.id, name:assigned.name } : null };
}

function assignRegistrationSale(db, bookingId, agentId, session) {
  const previous = bookingAssignment(db.salesCommission, inventory(db.records), bookingId);
  if (previous) {
    if (previous.agentId !== agentId) fail("This booking already has a Sales Partner. Change the assignment in Partner Management.",409);
    return;
  }
  apply(db, { action:"assignment", sourceKey:"booking:" + bookingId, agentId }, session);
}

module.exports = { handleSales, salesAgentRole:role, registrationSalesOptions, assignRegistrationSale };
