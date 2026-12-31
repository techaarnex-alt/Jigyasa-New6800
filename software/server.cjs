const { pbkdf2Sync, randomBytes, scryptSync, timingSafeEqual } = require("node:crypto");
const { existsSync } = require("node:fs");
const { mkdir, readFile, rename, rm, stat, writeFile } = require("node:fs/promises");
const path = require("node:path");
const operationsSchema = import("../features/staff-operations/operations-schema.js");
const { handleSales, salesAgentRole, registrationSalesOptions, assignRegistrationSale, attachPartnerAccount } = require("./sales-commission.cjs");
const { prepareRegistrationPlot } = require("./registration.cjs");
const { preparePlotInventory, prepareProjectStatusPlots } = require("./plot-inventory.cjs");
const { amountChanged, issueAmountGrant, hasAmountGrant, consumeAmountGrant, lockedMessage } = require("./amount-edit.cjs");
const passwordVault = require("./password-vault.cjs");
const { handleAdminCenter } = require("./admin-center.cjs");
const { handleCancellation } = require("./cancellation.cjs");
const { handlePayments } = require("./payments.cjs");
const { partnerCredentials } = require("./partner-credentials.cjs");
const partnerPortal = require("./partner-portal.cjs");
const { SessionStore, tokenKey } = require("./sessions.cjs");
const { handleBackup, dailyCopy } = require("./backup.cjs");

const localDatabasePath = path.join(__dirname, "data.json");
const legacyDatabasePath = path.resolve(__dirname, "../../data.json");
const databasePath = process.env.JIGYASA_DATA_PATH || (
  !existsSync(localDatabasePath) && existsSync(legacyDatabasePath) ? legacyDatabasePath : localDatabasePath
);
const sourceSoftwarePath = path.join(__dirname, "software.html");
const builtSoftwarePath = path.join(__dirname, "../dist/software/software.html");
const proofDirectory = path.join(path.dirname(databasePath), "payment-proofs");
const proofName = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
const proofTypes = { jpg:"image/jpeg", png:"image/png", webp:"image/webp" };
const sessions = new SessionStore(path.join(path.dirname(databasePath), "sessions.json"));
// Set by serve.cjs: this server holds the one copy of the data that every device uses.
const sharedServer = process.env.JIGYASA_SHARED === "1";
const sessionDuration = 1000 * 60 * 60 * 8;
let databaseMutationQueue = Promise.resolve();
const supportedModules = new Set(["buyers", "project-status", "registration", "promoter", "daybook", "investor", "registry", "hr", "attendance", "follow-up", "calls", "kisan", "expenses", "report", "admin", "accounts", "notes", "plot-management", "partner-management", "finance-management", "land-management", "driver-management", "vehicle-management", "crm", "visitor-management", "customer-management", "task-management", "project-report", "pending-balance-report", "franchise-buyers", "franchise-booking", "franchise-pendency", "franchise-dues", "franchise-sale-report", "franchise-plot-hold", "franchise-partners", "franchise-partner-accounts", "franchise-partner-transactions"]);
const adminOnlyModules = new Set(["investor", "kisan", "report", "accounts", "finance-management", "project-report", "pending-balance-report", "admin"]);
// Staff can view project availability and record only their own attendance.
const employeeModules = new Set(["buyers", "customer-management", "project-status", "attendance", "attendance-request"]);
const franchiseModules = new Set(["franchise-buyers", "franchise-booking", "project-status", "franchise-pendency", "franchise-dues", "franchise-sale-report", "franchise-plot-hold"]);
const partnerModules = new Set(["franchise-buyers", "project-status", "franchise-pendency", "franchise-dues", "franchise-sale-report"]);
const accountModules = new Set(["expenses", "report", "registration", "daybook", "registry", "plot-management", "land-management", "franchise-partner-accounts"]);
// Accounts staff need the partner list to select a payee, but cannot create or edit partners.
const accountReadOnlyModules = new Set(["franchise-partners"]);
const partnerReadOnlyModules = new Set(["project-status", "franchise-sale-report"]);
const managedRoles = new Set(["Employee", "Franchise", "Partner", "Account"]);
// Public website call-back requests: unauthenticated, so keep it small, validated and rate-limited.
const enquiryAttempts = new Map();
const enquirySites = new Set(["Metro Homes", "Sant Vihar", "Marbella Homes", "Not sure yet"]);
// Behind the hosting company's proxy every visitor has the same socket address.
function visitorAddress(request) {
  const forwarded = sharedServer ? String(request.headers["x-forwarded-for"] || "").split(",").at(-1).trim() : "";
  return forwarded || String(request.socket?.remoteAddress || "unknown");
}
// Ten wrong passwords for one login from one place: wait 15 minutes.
const loginFailures = new Map();
const loginWindow = 15 * 60 * 1000;
function recentLoginFailures(key) {
  const now = Date.now();
  for (const [name, times] of loginFailures) if (now - times.at(-1) > loginWindow) loginFailures.delete(name);
  return (loginFailures.get(key) || []).filter((time) => now - time < loginWindow);
}
// Accounts moved from browser storage keep their password: those hashes are PBKDF2 and shorter.
function passwordMatches(user, password) {
  if (!user?.passwordHash) return false;
  const expected = Buffer.from(user.passwordHash, "hex");
  const provided = expected.length === 32
    ? pbkdf2Sync(String(password || ""), user.salt, user.passwordIterations, 32, "sha256")
    : scryptSync(String(password || ""), user.salt, 64);
  return expected.length === provided.length && timingSafeEqual(provided, expected);
}
function enquiryRateLimited(request) {
  const key = visitorAddress(request);
  const now = Date.now();
  const recent = (enquiryAttempts.get(key) || []).filter((time) => now - time < 10 * 60 * 1000);
  if (recent.length >= 5) { enquiryAttempts.set(key, recent); return true; }
  recent.push(now);
  enquiryAttempts.set(key, recent);
  return false;
}
function send(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

function emptyDatabase() {
  return { users: [], records: [], activity: [] };
}

function normalizeDatabase(data) {
  return {
    users: Array.isArray(data?.users) ? data.users : [],
    records: Array.isArray(data?.records) ? data.records : [],
    activity: Array.isArray(data?.activity) ? data.activity : [],
    ...(data?.salesCommission ? { salesCommission:data.salesCommission } : {}),
    ...(data?.nextCustomer ? { nextCustomer:data.nextCustomer } : {}),
    ...(data?.nextReceipt ? { nextReceipt:data.nextReceipt } : {}),
  };
}

async function readDatabase() {
  try {
    return normalizeDatabase(JSON.parse(await readFile(databasePath, "utf8")));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    const data = emptyDatabase();
    await writeDatabase(data);
    return data;
  }
}

async function writeDatabase(data) {
  await dailyCopy(databasePath);
  const temporaryPath = `${databasePath}.${randomBytes(8).toString("hex")}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temporaryPath, databasePath);
}

// During a deploy the old and the new process can run together; only one may write at a time.
async function lockDatabase() {
  const lock = `${databasePath}.lock`;
  for (;;) {
    try {
      await mkdir(lock);
      return () => rm(lock, { recursive: true, force: true });
    } catch (error) {
      if (!["EEXIST", "EPERM"].includes(error.code)) throw error;
      const age = Date.now() - (await stat(lock).then((info) => info.mtimeMs, () => Date.now()));
      if (age > 20_000) await rm(lock, { recursive: true, force: true });
      else await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
}

// Changes whenever anything is saved. Open screens ask for it to know when to reload.
async function databaseVersion() {
  const info = await stat(databasePath);
  return `${info.mtimeMs}-${info.size}`;
}

// The form was opened before somebody else saved the same record.
function changedMeanwhile(request, existing) {
  const seen = request.headers["x-record-version"];
  return Boolean(existing && seen && seen !== existing.updatedAt);
}
const changedMessage = "Someone else changed this record while you had it open. The latest details are loaded now. Check them and save again.";

function serializeDatabaseMutation(work) {
  const task = databaseMutationQueue.catch(() => {}).then(async () => {
    const release = await lockDatabase();
    try { return await work(); } finally { await release(); }
  });
  databaseMutationQueue = task.catch(() => {});
  return task;
}

function getToken(request) {
  const header = request.headers.authorization || "";
  return header.startsWith("Bearer ") ? tokenKey(header.slice(7)) : "";
}

function requireSession(request, response) {
  const token = getToken(request);
  sessions.sync();
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    sessions.delete(token);
    send(response, 401, { error: "Your session has expired. Please sign in again." });
    return null;
  }
  return { token, session };
}

const bookingPrefix = "REGISTRATION_FORM:";
function bookingOf(record) {
  if (record?.module !== "registration" || !String(record.notes || "").startsWith(bookingPrefix)) return null;
  try { return JSON.parse(record.notes.slice(bookingPrefix.length)); } catch { return null; }
}

// Customer IDs are issued by the server. The same buyer (same mobile and name) keeps one ID.
function assignCustomerId(data, record, existing) {
  const booking = bookingOf(record);
  if (!booking) return;
  const who = item => JSON.stringify([String(item.mobile || "").replace(/\D/g,"").slice(-10), String(item.name || "").trim().toLowerCase()]);
  const others = data.records.filter(item => item.id !== record.id).map(bookingOf).filter(item => item?.customerId);
  let customerId = bookingOf(existing)?.customerId || others.find(item => who(item) === who(booking))?.customerId;
  if (!customerId) {
    const used = others.map(item => Number(/^JIC-(\d+)$/.exec(item.customerId)?.[1] || 0));
    const next = Math.max(data.nextCustomer || 1, ...used.map(number => number + 1));
    customerId = "JIC-" + String(next).padStart(4,"0");
    data.nextCustomer = next + 1;
  }
  record.notes = bookingPrefix + JSON.stringify({ ...booking, customerId });
}

async function readBody(request, limit = 1_000_000) {
  // Joined before decoding, so a Hindi letter split between two chunks is not damaged.
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk));
    size += chunk.length;
    if (size > limit) throw new Error("Request is too large.");
  }
  const body = Buffer.concat(chunks).toString("utf8");
  return body ? JSON.parse(body) : {};
}

function cleanText(value, limit = 500) {
  return String(value || "").trim().slice(0, limit);
}

function validUsername(username) {
  return /^[a-z0-9._-]{3,80}$/.test(username);
}

function validPassword(password) {
  return password.length >= 8 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password);
}

function createUser({ username, password, name, role, employeeRecordId = "" }) {
  const salt = randomBytes(16).toString("hex");
  return {
    username,
    name,
    role,
    salt,
    passwordHash: scryptSync(password, salt, 64).toString("hex"),
    employeeRecordId,
    createdAt: new Date().toISOString(),
  };
}

function sessionFor(user) {
  const token = randomBytes(32).toString("hex");
  const session = { username: user.username, name: user.name, role: user.role, expiresAt: Date.now() + sessionDuration };
  for (const [key, saved] of sessions) if (saved.expiresAt < Date.now()) sessions.delete(key);
  sessions.set(tokenKey(token), session);
  return { token, user: { name: user.name, role: user.role, username: user.username } };
}

function isAdmin(session) {
  return /admin/i.test(String(session?.role || ""));
}

function isPartner(session) {
  return /franchise|partner/i.test(String(session?.role || ""));
}

function isIndividualPartner(session) {
  return /partner/i.test(String(session?.role || ""));
}

function isAccount(session) {
  return /account/i.test(String(session?.role || ""));
}

function canAccessModule(session, module) {
  if (session.role === salesAgentRole) return false;
  if (isAdmin(session)) return true;
  if (isAccount(session)) return accountModules.has(module) || accountReadOnlyModules.has(module);
  if (isPartner(session)) return (isIndividualPartner(session) ? partnerModules : franchiseModules).has(module);
  return employeeModules.has(module);
}

function canModifyModule(session, module) {
  return canAccessModule(session, module) && !(isPartner(session) && partnerReadOnlyModules.has(module)) && !(isAccount(session) && accountReadOnlyModules.has(module));
}

function canAccessRecord(session, record) {
  if (!canAccessModule(session, record.module)) return false;
  if (["attendance-request", "customer-management"].includes(record.module)) return isAdmin(session) || record.owner === session.username;
  if (isIndividualPartner(session) && ["franchise-partner-accounts", "franchise-partner-transactions"].includes(record.module)) return record.owner === session.username || record.contact === session.name;
  return !isPartner(session) || record.module === "project-status" || record.owner === session.username;
}

function canModifyRecord(session, record) {
  if (record.module === "attendance-request") {
    return isAdmin(session) || (record.owner === session.username && record.status === "Pending");
  }
  // Buyer profiles are permanent customer records once created.
  if (record.module === "buyers") return false;
  if (record.module === "customer-management") return canModifyModule(session, record.module) && canAccessRecord(session, record);
  if (isIndividualPartner(session) && ["franchise-partner-accounts", "franchise-partner-transactions"].includes(record.module)) return canModifyModule(session, record.module) && (record.owner === session.username || record.contact === session.name);
  return canModifyModule(session, record.module) && (!isPartner(session) || record.owner === session.username);
}

function recordFrom(input, existing) {
  const timestamp = new Date().toISOString();
  return {
    id: existing?.id || randomBytes(5).toString("hex").toUpperCase(),
    module: cleanText(input.module, 50),
    title: cleanText(input.title, 140),
    contact: cleanText(input.contact, 160),
    reference: cleanText(input.reference, 160),
    amount: cleanText(input.amount, 80),
    ...(input.module === "project-status" && (input.charges !== undefined || existing?.charges !== undefined)
      ? { charges:String(input.charges ?? existing?.charges ?? "").trim() } : {}),
    status: cleanText(input.status, 80) || "Open",
    notes: cleanText(input.notes, 4000),
    owner: existing?.owner || cleanText(input.owner, 80),
    kept: Boolean(input.kept),
    locked: Boolean(existing?.locked || input.locked || input.module === "notes"),
    createdAt: existing?.createdAt || timestamp,
    updatedAt: timestamp,
    // Editing a booking must not lose its payments or receipt number.
    ...(existing?.payments ? { payments: existing.payments } : {}),
    ...(existing?.receiptNo ? { receiptNo: existing.receiptNo } : {}),
  };
}

async function handleApi(request, response, pathname) {
  if (pathname === "/api/setup-status" && request.method === "GET") {
    const data = await readDatabase();
    return send(response, 200, { setupRequired: data.users.length === 0, ...(sharedServer ? { shared: true } : {}) });
  }

  if (pathname === "/api/setup" && request.method === "POST") {
    return serializeDatabaseMutation(async () => {
      const input = await readBody(request);
      const username = cleanText(input.username, 80).toLowerCase();
      const password = String(input.password || "");
      const name = cleanText(input.name, 140);
      const data = await readDatabase();
      if (data.users.length) return send(response, 409, { error: "Initial setup has already been completed. Sign in with an existing account." });
      if (!validUsername(username)) return send(response, 400, { error: "Login ID must contain 3–80 lowercase letters, numbers, dots, hyphens, or underscores." });
      if (!validPassword(password)) return send(response, 400, { error: "Use at least 8 characters with uppercase, lowercase, and a number." });
      if (!name) return send(response, 400, { error: "Administrator name is required." });
      const user = createUser({ username, password, name, role: "Administrator" });
      data.users.push(user);
      await writeDatabase(data);
      return send(response, 201, sessionFor(user));
    });
  }

  if (pathname === "/api/login" && request.method === "POST") {
    const { username, password, accessType } = await readBody(request);
    const attempt = `${visitorAddress(request)} ${cleanText(username, 80).toLowerCase()}`;
    const failures = recentLoginFailures(attempt);
    if (failures.length >= 10) return send(response, 429, { error: "Too many wrong passwords. Try again after 15 minutes." });
    const data = await readDatabase();
    const user = data.users.find((candidate) => candidate.username.toLowerCase() === cleanText(username, 80).toLowerCase());
    const valid = passwordMatches(user, password);
    if (valid) loginFailures.delete(attempt);
    else loginFailures.set(attempt, [...failures, Date.now()]);
    const requestedRole = cleanText(accessType, 40).toLowerCase();
    const roleMatches = !requestedRole || requestedRole === String(user?.role || "").toLowerCase() || (requestedRole === "admin" && isAdmin(user)) || (requestedRole === "partner" && user?.role === salesAgentRole);
    if (!valid || !roleMatches) return send(response, 401, { error: "Incorrect login ID, password, or access type." });
    if (user.role === salesAgentRole) {
      return serializeDatabaseMutation(async () => {
        const current = await readDatabase();
        const account = current.users.find(candidate => candidate.username === user.username && candidate.role === salesAgentRole);
        const agent = current.salesCommission?.agents.find(item => item.username === user.username);
        if (!account || account.passwordHash !== user.passwordHash || !agent?.active) {
          return send(response,401,{ error:"Incorrect credentials or inactive sales account." });
        }
        account.lastLogin = new Date().toISOString();
        await writeDatabase(current);
        return send(response,200,sessionFor(account));
      });
    }
    return send(response, 200, sessionFor(user));
  }

  if (pathname === "/api/logout" && request.method === "POST") {
    sessions.delete(getToken(request));
    return send(response, 200, { ok: true });
  }

  if (pathname === "/api/enquiries" && request.method === "POST") {
    const input = await readBody(request);
    // Hidden honeypot field: real visitors leave it empty. Pretend success so bots do not retry.
    if (cleanText(input.website, 200)) return send(response, 201, { ok: true });
    if (enquiryRateLimited(request)) return send(response, 429, { error: "Too many requests. Please call +91 93360 81002 instead." });
    const name = cleanText(input.name, 120);
    const phone = cleanText(input.phone, 20).replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
    const site = enquirySites.has(cleanText(input.site, 60)) ? cleanText(input.site, 60) : "Not sure yet";
    if (name.length < 2) return send(response, 400, { error: "Please enter your name." });
    if (!/^[6-9]\d{9}$/.test(phone)) return send(response, 400, { error: "Please enter a valid 10-digit mobile number." });
    return serializeDatabaseMutation(async () => {
      const data = await readDatabase();
      const record = recordFrom({ module: "follow-up", title: `Website call-back: ${name}`, contact: phone, reference: site, status: "Call pending", notes: `Submitted from the public website contact form on ${new Date().toISOString()}.`, owner: "website" }, null);
      data.records.unshift(record);
      data.activity.unshift({ id: randomBytes(10).toString("hex"), action: "Created", module: record.module, title: record.title, reference: record.reference, status: record.status, by: "Website enquiry", at: new Date().toISOString() });
      data.activity = data.activity.slice(0, 1000);
      await writeDatabase(data);
      return send(response, 201, { ok: true });
    });
  }

  const auth = requireSession(request, response);
  if (!auth) return;
  if (pathname === "/api/partner-portal/openapi" && request.method === "GET") {
    return isAdmin(auth.session) ? send(response,200,require("./partner-portal.openapi.json")) : send(response,403,{ error:"Administrator access required." });
  }

  const revokeSalesSessions = (username, except) => {
    for (const [token, session] of sessions) if (token !== except && session.username === username) sessions.delete(token);
  };
  if (pathname === "/api/sales-commission") {
    return handleSales(request,response,auth.session,{ isAdmin,send,readDatabase,writeDatabase,readBody,serializeDatabaseMutation,
      createUser,validUsername,validPassword,revoke:revokeSalesSessions });
  }
  if (auth.session.role === salesAgentRole && pathname !== "/api/password" && !(pathname === "/api/records" && request.method === "GET")) {
    return send(response,403,{ error:"This action is outside your sales workspace." });
  }
  if (pathname === "/api/changes" && request.method === "GET") {
    return send(response, 200, { version: await databaseVersion() });
  }
  if (pathname.startsWith("/api/storage/")) {
    return handleBackup(request, response, pathname, auth.session, { isAdmin, send, readBody, readDatabase, writeDatabase, serializeDatabaseMutation,
      databasePath, proofDirectory, signOutAll: () => { for (const key of [...sessions.keys()]) sessions.delete(key); } });
  }
  if (pathname === "/api/amount-edit/unlock" && request.method === "POST") {
    const { id, kind, password } = await readBody(request, 4096);
    const data = await readDatabase();
    if (kind === "sales-assignment") {
      if (!isAdmin(auth.session)) return send(response, 403, { error: "You cannot edit this assignment." });
      if (!data.salesCommission?.assignments.some(item => item.id === id))
        return send(response, 404, { error: "Assignment not found." });
    } else {
      const record = data.records.find(item => item.id === id);
      if (!record) return send(response, 404, { error: "Record not found." });
      if (!canModifyRecord(auth.session, record)) return send(response, 403, { error: "You cannot edit this record." });
      if (record.cancellation) return send(response, 409, { error: "A cancelled booking cannot be edited." });
    }
    const grant = issueAmountGrant(auth.session, `${kind === "sales-assignment" ? "sale" : "record"}:${id}`, password);
    return send(response, grant.status || 200, grant);
  }
  if (/^\/api\/bookings\/[^/]+\/(payment|remove-payment|booking-receipt)$/.test(pathname)) {
    return handlePayments(request,response,pathname,auth.session,{ send,isAdmin,canModifyRecord,readBody,readDatabase,writeDatabase,serializeDatabaseMutation });
  }
  if (pathname.startsWith("/api/bookings/")) {
    return handleCancellation(request,response,pathname,auth.session,{ send,isAdmin,readBody,readDatabase,writeDatabase,serializeDatabaseMutation,
      photoExists:id => proofName.test(id) && existsSync(path.join(proofDirectory,id)) });
  }
  // Payment and cancellation application photos: stored as files beside the database, visible only to registration staff.
  if (pathname === "/api/payment-proofs" && request.method === "POST") {
    if (!canModifyModule(auth.session,"registration")) return send(response,403,{ error:"You do not have access to registration." });
    const { image } = await readBody(request, 3_000_000);
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(String(image || ""));
    const bytes = match ? Buffer.from(match[2],"base64") : null;
    const genuine = bytes && (match[1] === "jpeg" ? bytes.subarray(0,3).toString("hex") === "ffd8ff" :
      match[1] === "png" ? bytes.subarray(0,4).toString("hex") === "89504e47" : bytes.subarray(8,12).toString() === "WEBP");
    if (!genuine || bytes.length > 2_000_000) return send(response,400,{ error:"Attach a JPG, PNG or WebP photo under 2 MB." });
    const id = randomBytes(16).toString("hex") + "." + (match[1] === "jpeg" ? "jpg" : match[1]);
    await mkdir(proofDirectory,{ recursive:true });
    await writeFile(path.join(proofDirectory,id),bytes);
    return send(response,201,{ id });
  }
  if (pathname.startsWith("/api/payment-proofs/") && request.method === "GET") {
    if (!canAccessModule(auth.session,"registration")) return send(response,403,{ error:"You do not have access to registration." });
    const id = pathname.slice("/api/payment-proofs/".length);
    const file = proofName.test(id) ? await readFile(path.join(proofDirectory,id)).catch(() => null) : null;
    if (!file) return send(response,404,{ error:"Photo not found." });
    response.writeHead(200,{ "Content-Type":proofTypes[id.split(".")[1]], "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff" });
    return response.end(file);
  }
  const unlockedCreate = pathname === "/api/admin-center/create-user" && (auth.session.editUntil || 0) > Date.now();
  if (pathname.startsWith("/api/admin-center/") && !unlockedCreate) {
    const sales = (req, res) => handleSales(req,res,auth.session,{ isAdmin,send,readDatabase,writeDatabase,readBody,serializeDatabaseMutation,
      createUser,validUsername,validPassword,revoke:revokeSalesSessions });
    return handleAdminCenter(request,response,pathname,auth.session,{ isAdmin,send,readBody,readDatabase,writeDatabase,serializeDatabaseMutation,
      createUser,validPassword,handleSales:sales,
      signOut:username => { for (const [token, session] of sessions) if (session.username === username) sessions.delete(token); } });
  }
  if (pathname === "/api/registration-associates" && request.method === "GET") {
    if (!canModifyModule(auth.session,"registration")) return send(response,403,{ error:"You do not have access to registration." });
    const db = await readDatabase();
    const bookingId = new URL(request.url,"http://localhost").searchParams.get("booking");
    if (bookingId && !db.records.some(record => record.id === bookingId && record.module === "registration" && canModifyRecord(auth.session,record))) {
      return send(response,404,{ error:"Registration booking not found." });
    }
    return send(response,200,registrationSalesOptions(db,bookingId));
  }
  if (pathname === "/api/users" && request.method === "GET") {
    if (!isAdmin(auth.session)) return send(response, 403, { error: "Only an administrator can view login accounts." });
    const data = await readDatabase();
    const users = data.users.map(({ username, name, role, employeeRecordId, createdAt }) => ({ username, name, role, employeeRecordId, createdAt }));
    return send(response, 200, { users });
  }

  if ((pathname === "/api/users" && request.method === "POST") ||
    (unlockedCreate && request.method === "POST")) {
    if (!isAdmin(auth.session)) return send(response, 403, { error: "Only an administrator can create login IDs." });
    return serializeDatabaseMutation(async () => {
      const input = await readBody(request);
      const username = cleanText(input.username, 80).toLowerCase();
      const password = String(input.password || "");
      const name = cleanText(input.name, 140);
      const role = cleanText(input.role, 40);
      if (!validUsername(username)) return send(response, 400, { error: "Login ID must contain 3–80 lowercase letters, numbers, dots, hyphens, or underscores." });
      if (!validPassword(password)) return send(response, 400, { error: "Use at least 8 characters with uppercase, lowercase, and a number." });
      if (!name) return send(response, 400, { error: "Account holder name is required." });
      if (!managedRoles.has(role)) return send(response, 400, { error: "Choose Employee, Franchise, Partner, or Account access." });
      const data = await readDatabase();
      if (data.users.some(user => user.username.toLowerCase() === username)) return send(response, 409, { error: "This login ID is already in use." });
      const user = createUser({ username, password, name, role:role === "Partner" ? salesAgentRole : role, employeeRecordId: cleanText(input.employeeRecordId, 80) });
      data.users.push(user);
      if (role === "Partner") attachPartnerAccount(data,user);
      await writeDatabase(data);
      return send(response, 200, { user: { username, name, role, employeeRecordId: user.employeeRecordId, createdAt: user.createdAt } });
    });
  }

  if (pathname === "/api/employee-users" && request.method === "POST") {
    if (!isAdmin(auth.session)) return send(response, 403, { error: "Only an administrator can create employee login IDs." });
    return serializeDatabaseMutation(async () => {
      const input = await readBody(request);
      const username = cleanText(input.username, 80).toLowerCase();
      const password = String(input.password || "");
      const name = cleanText(input.name, 140);
      if (!validUsername(username)) return send(response, 400, { error: "Login ID must contain 3–80 lowercase letters, numbers, dots, hyphens, or underscores." });
      if (!validPassword(password)) return send(response, 400, { error: "Use at least 8 characters with uppercase, lowercase, and a number." });
      if (!name) return send(response, 400, { error: "Employee name is required." });
      const data = await readDatabase();
      const existing = data.users.find(user => user.username.toLowerCase() === username);
      if (existing) return send(response, 409, { error: "This login ID is already in use." });
      data.users.push(createUser({ username, password, name, role: "Employee", employeeRecordId: cleanText(input.employeeRecordId, 80) }));
      await writeDatabase(data);
      return send(response, 200, { user: { username, name, role: "Employee" } });
    });
  }

  if (pathname === "/api/partners" && request.method === "POST") {
    if (!isAdmin(auth.session)) return send(response, 403, { error: "Only an administrator can add partners and create their login IDs." });
    return serializeDatabaseMutation(async () => {
      const input = await readBody(request);
      const partner = input.record || {};
      const name = cleanText(partner.title, 140);
      if (!new Set(["partner-management", "franchise-partners"]).has(partner.module) || partner.id) return send(response, 400, { error: "A new partner profile is required." });
      if (!name) return send(response, 400, { error: "Partner name is required." });
      const prefix = "PARTNER_FORM:";
      let profile = {};
      if (String(partner.notes || "").startsWith(prefix)) {
        try { profile = JSON.parse(partner.notes.slice(prefix.length)); }
        catch { return send(response, 400, { error: "Invalid partner profile." }); }
        if (!profile || typeof profile !== "object" || Array.isArray(profile)) return send(response, 400, { error: "Invalid partner profile." });
      }
      let credentials;
      try { credentials = partnerCredentials(name, profile.mobile || partner.contact); }
      catch (error) { return send(response, error.status || 400, { error: error.message }); }
      const { username, password } = credentials;
      const data = await readDatabase();
      if (data.users.some(user => user.username.toLowerCase() === username.toLowerCase())) return send(response, 409, { error: "A partner login with these initials and mobile ending already exists." });
      if (String(partner.notes || "").startsWith(prefix)) partner.notes = prefix + JSON.stringify({ ...profile, mobile: password, loginId: username });
      const record = recordFrom(partner, null);
      const account = createUser({ username, password, name, role: salesAgentRole, employeeRecordId: record.id });
      data.users.push(account);
      attachPartnerAccount(data,account,{ mobile:password, email:cleanText(profile.email,160), address:cleanText(profile.address,350) });
      data.records.unshift(record);
      data.activity = data.activity || [];
      data.activity.unshift({ id: randomBytes(10).toString("hex"), action: "Created", module: record.module, title: record.title, reference: record.reference, status: record.status, by: auth.session.name, at: new Date().toISOString() });
      data.activity = data.activity.slice(0, 1000);
      await writeDatabase(data);
      return send(response, 201, { record, user: { username, name, role: "Partner" } });
    });
  }

  if (pathname === "/api/password" && request.method === "POST") {
    const { currentPassword, newPassword } = await readBody(request);
    return serializeDatabaseMutation(async () => {
      if (!validPassword(String(newPassword || ""))) return send(response, 400, { error: "Use at least 8 characters with uppercase, lowercase, and a number." });
      const data = await readDatabase();
      const user = data.users.find((candidate) => candidate.username === auth.session.username);
      if (user?.role === salesAgentRole && (!data.salesCommission?.agents.find(agent => agent.username === user.username)?.active ||
        String(newPassword || "").length > 128 || currentPassword === newPassword)) {
        return send(response,400,{ error:"Choose a different password of at most 128 characters for your active sales account." });
      }
      const valid = passwordMatches(user, currentPassword);
      if (!valid) return send(response, 400, { error: "Your current password is incorrect." });
      user.salt = randomBytes(16).toString("hex");
      user.passwordHash = scryptSync(String(newPassword), user.salt, 64).toString("hex");
      if (user.role === salesAgentRole) {
        user.salesMustChange = false;
        const agent = data.salesCommission.agents.find(item => item.username === user.username);
        agent.secret = passwordVault.seal(newPassword);
      }
      await writeDatabase(data);
      if (user.role === salesAgentRole) revokeSalesSessions(user.username,auth.token);
      return send(response, 200, { ok: true });
    });
  }

  if (pathname === "/api/records" && request.method === "GET") {
    const data = await readDatabase();
    const records = data.records.filter((record) => canAccessRecord(auth.session, record));
    const activity = isAdmin(auth.session) ? (data.activity || []).slice(0, 100) : [];
    const salesAccount = auth.session.role === salesAgentRole ? data.users.find(user => user.username === auth.session.username) : null;
    if (salesAccount && !data.salesCommission?.agents.find(agent => agent.username === salesAccount.username)?.active) return send(response,403,{ error:"Your sales account is inactive." });
    return send(response, 200, { records, activity, ...(isAdmin(auth.session) ? { bookingRequests: partnerPortal.pendingBookings(data) } : {}), user: { name: auth.session.name, role: auth.session.role, username: auth.session.username,
      ...(salesAccount ? { mustChangePassword:Boolean(salesAccount.salesMustChange), permissions:data.salesCommission.agents.find(agent => agent.username === salesAccount.username)?.permissions } : {}) } });
  }

  if (pathname === "/api/operations" && request.method === "POST") {
    const input = await readBody(request);
    const { isOperationLink, operations, operationsPrefix, validateOperation } = await operationsSchema;
    const definition = Object.hasOwn(operations, input.module) && operations[input.module];
    if (!definition || !canModifyModule(auth.session, input.module)) return send(response, 403, { error:"You do not have access to this form." });
    return serializeDatabaseMutation(async () => {
      const data = await readDatabase();
      const existing = input.id ? data.records.find(record => record.id === input.id && record.module === input.module) : null;
      if (input.id && !existing) return send(response, 404, { error:"Record not found." });
      if (existing && !canModifyRecord(auth.session, existing)) return send(response, 403, { error:"You cannot edit this record." });
      if (changedMeanwhile(request, existing)) return send(response, 409, { error: changedMessage });
      const attendance = input.module === "attendance-request";
      const review = attendance && isAdmin(auth.session);
      if (review && !existing) return send(response, 400, { error:"Choose an existing attendance request to review." });
      let values;
      try {
        const submitted = review ? { ...JSON.parse(existing.notes.slice(operationsPrefix.length)), status:input.values?.status } : input.values;
        values = validateOperation(input.module, attendance && !review ? { ...submitted, status:"Pending" } : (submitted || {}));
        for (const field of definition.fields) {
          if (field.link && values[field.name] && !data.records.some(record =>
            record.id === values[field.name] && isOperationLink(record, field.link) &&
            canAccessRecord(auth.session, record))) {
            throw new Error("Choose an existing " + field.label.toLowerCase() + ".");
          }
        }
      } catch (error) {
        return send(response, 400, { error:error.message });
      }
      const record = recordFrom({
        module:input.module, title:attendance ? (existing?.title || auth.session.name) : values.title,
        contact:attendance ? (existing?.contact || auth.session.username) : values.contact,
        reference:attendance ? values.date : values.reference, amount:values.amount, status:values.status,
        notes:operationsPrefix + JSON.stringify(values), owner:auth.session.username, kept:existing?.kept
      }, existing);
      const changed = await amountChanged(existing, record);
      const scope = `record:${record.id}`;
      if (changed && !hasAmountGrant(auth.session, scope, request.headers["x-amount-edit-token"]))
        return send(response, 423, { error: lockedMessage });
      if (existing) data.records[data.records.indexOf(existing)] = record;
      else data.records.unshift(record);
      data.activity.unshift({ id:randomBytes(10).toString("hex"), action:existing ? "Updated" : "Created", module:record.module,
        title:record.title, reference:record.reference, status:record.status, by:auth.session.name, at:record.updatedAt });
      data.activity = data.activity.slice(0, 1000);
      await writeDatabase(data);
      if (changed) consumeAmountGrant(auth.session, scope);
      return send(response, existing ? 200 : 201, { record });
    });
  }

  if (pathname === "/api/operations/import" && request.method === "POST") {
    const { module, rows } = await readBody(request);
    if (!["crm", "visitor-management"].includes(module) || !canModifyModule(auth.session, module)) {
      return send(response, 403, { error:"You do not have access to this import." });
    }
    if (!Array.isArray(rows) || !rows.length || rows.length > 200) return send(response, 400, { error:"Import between 1 and 200 rows at a time." });
    const { operationsPrefix, validateOperation } = await operationsSchema;
    const candidates = [];
    for (const [index, row] of rows.entries()) {
      try {
        if (!row || typeof row !== "object") throw new Error("Expected a data row.");
        const values = validateOperation("crm", { title:row.name, contact:row.phone, email:row.email, reference:row.project,
          source:row.source, followUp:module === "crm" ? row.follow_up : row.visit_date, description:row.notes });
        const visitor = module === "visitor-management";
        const reference = visitor ? [values.followUp, values.reference].filter(Boolean).join(" / ") : values.reference;
        const notes = visitor ? [cleanText(row.purpose, 140), values.description].filter(Boolean).join(" — ") : operationsPrefix + JSON.stringify(values);
        if (reference.length > 160) throw new Error("The combined date and project must be 160 characters or fewer.");
        candidates.push({ module, ...values, reference, notes, owner:auth.session.username });
      } catch (error) {
        return send(response, 400, { error:"Data row " + (index + 1) + ": " + error.message });
      }
    }
    return serializeDatabaseMutation(async () => {
      const data = await readDatabase();
      const key = row => {
        let email = module === "crm" ? (row.email || "") : "";
        if (module === "crm" && !email && row.notes?.startsWith(operationsPrefix)) {
          try { email = JSON.parse(row.notes.slice(operationsPrefix.length))?.email || ""; } catch {}
        }
        return JSON.stringify([row.title, row.contact, row.reference, email].map(value => String(value || "").trim().toLowerCase()));
      };
      const seen = new Set(data.records.filter(record => record.module === module).map(key));
      const records = [];
      for (const candidate of candidates) {
        const identity = key(candidate);
        if (seen.has(identity)) continue;
        seen.add(identity);
        records.push(recordFrom(candidate, null));
      }
      if (records.length) {
        data.records.unshift(...records);
        data.activity.unshift(...records.map(record => ({ id:randomBytes(10).toString("hex"), action:"Imported", module,
          title:record.title, reference:record.reference, status:record.status, by:auth.session.name, at:record.updatedAt })));
        data.activity = data.activity.slice(0, 1000);
        await writeDatabase(data);
      }
      return send(response, 200, { records, skipped:rows.length - records.length });
    });
  }

  if (pathname === "/api/plot-inventory" && request.method === "POST") {
    if (!canModifyModule(auth.session, "plot-management"))
      return send(response, 403, { error: "You do not have permission to change plot inventory." });
    const { entries } = await readBody(request);
    return serializeDatabaseMutation(async () => {
      const data = await readDatabase();
      const prepared = preparePlotInventory(entries, data.records);
      if (prepared.error) return send(response, prepared.status || 400, { error: prepared.error });
      if (prepared.changes.some(({ existing }) => existing && !canModifyRecord(auth.session, existing)))
        return send(response, 403, { error: "You do not have permission to change this plot inventory record." });
      if (prepared.changes.length === 1 && changedMeanwhile(request, prepared.changes[0].existing))
        return send(response, 409, { error: changedMessage });
      const records = [];
      const amountScopes = [];
      for (const { input, existing } of prepared.changes) {
        const record = recordFrom({
          ...input,
          owner: isAdmin(auth.session) ? "" : auth.session.username,
          kept: existing?.kept,
        }, existing);
        if (await amountChanged(existing, record)) {
          const scope = `record:${record.id}`;
          if (!hasAmountGrant(auth.session, scope, request.headers["x-amount-edit-token"]))
            return send(response, 423, { error: lockedMessage });
          amountScopes.push(scope);
        }
        if (existing) data.records[data.records.findIndex(item => item.id === existing.id)] = record;
        else data.records.unshift(record);
        data.activity.unshift({
          id: randomBytes(10).toString("hex"), action: existing ? "Updated" : "Created",
          module: record.module, title: record.title, reference: record.reference,
          status: record.status, by: auth.session.name, at: record.updatedAt,
        });
        records.push(record);
      }
      data.activity = data.activity.slice(0, 1000);
      await writeDatabase(data);
      for (const scope of amountScopes) consumeAmountGrant(auth.session, scope);
      return send(response, 200, { records });
    });
  }

  if (pathname === "/api/records" && request.method === "POST") {
    const input = await readBody(request);
    const { operations } = await operationsSchema;
    return serializeDatabaseMutation(async () => {
      if (!cleanText(input.module, 50) || !cleanText(input.title, 140)) return send(response, 400, { error: "Module and record title are required." });
      if (input.module === "project-status" && input.charges != null) {
        const charges = String(input.charges).trim();
        if (charges && !/^\d{1,10}(?:\.\d{1,2})?$/.test(charges)) {
          return send(response, 400, { error:"Enter a non-negative charge with up to two decimal places." });
        }
      }
      const data = await readDatabase();
      const index = input.id ? data.records.findIndex((record) => record.id === input.id) : -1;
      const existing = index >= 0 ? data.records[index] : null;
      if (Object.hasOwn(operations, input.module) || (existing && Object.hasOwn(operations, existing.module))) {
        return send(response, 400, { error:"Use the module’s own form to save this record." });
      }
      if (!supportedModules.has(input.module) && !existing) return send(response, 400, { error: "This dashboard module is not available." });
      if (["partner-management", "franchise-partners"].includes(input.module) && !existing) return send(response, 400, { error: "Create partners from Partner Management so each partner receives a login ID and password." });
      if (!canModifyModule(auth.session, input.module) || (existing && !canModifyRecord(auth.session, existing))) return send(response, 403, { error: "You do not have permission to change this module or record." });
      if (changedMeanwhile(request, existing)) return send(response, 409, { error: changedMessage });
      if (!isAdmin(auth.session)) input.owner = existing?.owner || auth.session.username;
      if (input.module === "attendance" && !isAdmin(auth.session)) {
        if (!/^LOCATION:-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?;accuracy:\d+/i.test(String(input.reference || ""))) return send(response, 400, { error: "Current device location is required before attendance can be marked." });
        input.title = auth.session.name;
        input.contact = auth.session.username;
        input.status = "Present";
      }
      if (existing?.cancellation) return send(response, 409, { error: "This booking is cancelled and cannot be edited. Make a new booking instead." });
      const record = recordFrom(input, index >= 0 ? data.records[index] : null);
      const changed = await amountChanged(existing, record);
      const amountScope = `record:${record.id}`;
      if (changed && !hasAmountGrant(auth.session, amountScope, request.headers["x-amount-edit-token"]))
        return send(response, 423, { error: lockedMessage });
      const inventoryRecords = [];
      if (input.module === "project-status" && Object.hasOwn(input, "plotEntries")) {
        if (!canModifyModule(auth.session, "plot-management"))
          return send(response, 403, { error: "You do not have permission to add plot inventory." });
        if (input.id && (existing?.module !== "project-status" || existing.reference))
          return send(response, 400, { error: "This project already has a block. Add more blocks and plots from Plot Management." });
        const prepared = prepareProjectStatusPlots(record.title, record.reference, input.plotEntries, data.records.filter(item => item !== existing));
        if (prepared.error) return send(response, prepared.status || 400, { error: prepared.error });
        for (const { input: entry } of prepared.changes) {
          inventoryRecords.push(recordFrom({ ...entry, owner: isAdmin(auth.session) ? "" : auth.session.username }, null));
        }
      }
      let plotRecord;
      let agentId = "";
      if (input.module === "registration" && Object.hasOwn(input,"registrationPlotId")) {
        if (input.id && existing?.module !== "registration") return send(response,404,{ error:"Registration booking not found." });
        if (String(input.notes || "").length > 4000) return send(response,400,{ error:"The booking details are too long to save." });
        record.status = existing?.status || "Booked";
        assignCustomerId(data, record, existing);
        const plots = data.records.filter(item => item.module === "plot-management");
        const plot = plots.find(item => item.id === input.registrationPlotId);
        if (!plot) return send(response,404,{ error:"Plot not found." });
        if (!canModifyRecord(auth.session,plot)) return send(response,403,{ error:"You do not have permission to book this plot." });
        agentId = cleanText(input.salesAssociateId,80);
        const changes = prepareRegistrationPlot(record,existing,plot,plots,agentId);
        if (changes.error) return send(response,changes.status || 400,{ error:changes.error });
        record.notes = changes.notes;
        plotRecord = recordFrom({ ...plot, status:changes.plotStatus, notes:changes.plotNotes },plot);
        data.records[data.records.indexOf(plot)] = plotRecord;
      }
      if (index >= 0) data.records[index] = record;
      else data.records.unshift(record);
      data.records.unshift(...inventoryRecords);
      if (agentId) {
        try {
          assignRegistrationSale(data,record.id,agentId,auth.session,cleanText(input.partnerRate,20));
          if (isAdmin(auth.session)) partnerPortal.completeBooking(data, cleanText(input.bookingRequestId,80), record, auth.session);
        }
        catch (error) {
          if (!error.status) throw error;
          return send(response,error.status,{ error:error.message });
        }
      }
      data.activity = data.activity || [];
      data.activity.unshift({ id: randomBytes(10).toString("hex"), action: index >= 0 ? "Updated" : "Created", module: record.module, title: record.title, reference: record.reference, status: record.status, by: auth.session.name, at: new Date().toISOString() });
      if (plotRecord) data.activity.unshift({ id:randomBytes(10).toString("hex"), action:"Updated", module:plotRecord.module,
        title:plotRecord.title, reference:plotRecord.reference, status:plotRecord.status, by:auth.session.name, at:plotRecord.updatedAt });
      data.activity.unshift(...inventoryRecords.map(item => ({ id: randomBytes(10).toString("hex"), action: "Created", module: item.module,
        title: item.title, reference: item.reference, status: item.status, by: auth.session.name, at: item.updatedAt })));
      data.activity = data.activity.slice(0, 1000);
      await writeDatabase(data);
      if (changed) consumeAmountGrant(auth.session, amountScope);
      return send(response, 200, { record, ...(plotRecord ? { plotRecord } : {}), ...(inventoryRecords.length ? { inventoryRecords } : {}) });
    });
  }

  const deleteMatch = pathname.match(/^\/api\/records\/([^/]+)$/);
  if (deleteMatch && request.method === "DELETE") {
    const id = decodeURIComponent(deleteMatch[1]);
    return serializeDatabaseMutation(async () => {
      const data = await readDatabase();
      const index = data.records.findIndex((record) => record.id === id);
      if (index < 0) return send(response, 404, { error: "Record not found." });
      if (!canModifyRecord(auth.session, data.records[index])) return send(response, 403, { error: "You do not have permission to delete this record." });
      if (data.records[index].locked) return send(response, 403, { error: "Protected cheque notes cannot be deleted." });
      if (data.records[index].cancellation) return send(response, 409, { error: "A cancelled booking is kept for the money record and cannot be deleted." });
      const [deleted] = data.records.splice(index, 1);
      data.activity = data.activity || [];
      data.activity.unshift({ id: randomBytes(10).toString("hex"), action: "Deleted", module: deleted.module, title: deleted.title, reference: deleted.reference, status: deleted.status, by: auth.session.name, at: new Date().toISOString() });
      data.activity = data.activity.slice(0, 1000);
      await writeDatabase(data);
      return send(response, 200, { deleted });
    });
  }

  const keepMatch = pathname.match(/^\/api\/records\/([^/]+)\/keep$/);
  if (keepMatch && request.method === "POST") {
    const id = decodeURIComponent(keepMatch[1]);
    return serializeDatabaseMutation(async () => {
      const data = await readDatabase();
      const record = data.records.find((item) => item.id === id);
      if (!record) return send(response, 404, { error: "Record not found." });
      if (!canModifyRecord(auth.session, record)) return send(response, 403, { error: "You do not have permission to change this record." });
      record.kept = !record.kept;
      record.updatedAt = new Date().toISOString();
      data.activity = data.activity || [];
      data.activity.unshift({ id: randomBytes(10).toString("hex"), action: record.kept ? "Kept" : "Unkept", module: record.module, title: record.title, reference: record.reference, status: record.status, by: auth.session.name, at: record.updatedAt });
      data.activity = data.activity.slice(0, 1000);
      await writeDatabase(data);
      return send(response, 200, { record });
    });
  }

  return send(response, 404, { error: "API route not found." });
}

module.exports = async function serveSoftware(request, response, next, { development = false, transformHtml } = {}) {
  const pathname = new URL(request.url, "http://localhost").pathname;
  const isApi = pathname.startsWith("/api/");
  if (!isApi && pathname !== "/software" && pathname !== "/software.html") return next();

  try {
    if (isApi) return await handleApi(request, response, pathname);
    const html = await readFile(development ? sourceSoftwarePath : builtSoftwarePath, "utf8");
    const content = transformHtml ? await transformHtml(html) : html;
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    response.end(content);
  } catch (error) {
    const status = error instanceof SyntaxError ? 400 : 500;
    send(response, status, { error: status === 400 ? "Invalid request data." : "The server could not complete that action." });
  }
};
