import { priceError, priceFields } from "./booking-price.js";
export function createAdminCenterService({ randomBytes, prepareRegistrationPlot, checkEditPassword, unlockMs }) {
// Admin section: every record can be viewed, and edited only after the edit password is entered.

const isUnlocked = session => (session.editUntil || 0) > Date.now();
const notesPattern = /^([A-Z_]+:{1,2})(\{[\s\S]*\})$/;
// Fields that link records to each other. Changing them here would break the link.
const fixed = /^(entity|registrationId|commissionSource|siteAddress|partner|partnerName|partnerCommission|plcAmount|totalPrice)$|Proof$|password/i;

function fixedKeys(record, details) {
  if (record.module === "registration") return ["project", "block", "plotNumber", "customerId"];
  if (record.module !== "plot-management") return [];
  return details.entity === "plot" ? ["project", "block", "number"] : ["name", "project"];
}

function editRecord(data, input, session) {
  const index = data.records.findIndex(item => item.id === input.id);
  if (index < 0) return { status:404, error:"Record not found." };
  const existing = data.records[index];
  const record = { ...existing, updatedAt:new Date().toISOString() };
  const limits = { title:140, contact:160, reference:160, amount:80, status:80 };
  const linked = record.module === "plot-management" ? ["title", "contact", "reference"] : [];
  for (const [name, limit] of Object.entries(limits)) {
    if (typeof input[name] === "string" && !linked.includes(name)) record[name] = input[name].trim().slice(0, limit);
  }
  if (existing.cancellation) return { status:409, error:"A cancelled booking cannot be edited." };
  if (!record.title) return { status:400, error:"The record title cannot be empty." };
  const match = notesPattern.exec(existing.notes || "");
  if (match) {
    let details;
    try { details = JSON.parse(match[2]); } catch { return { status:400, error:"These details cannot be edited." }; }
    const locked = fixedKeys(record, details);
    for (const [name, value] of Object.entries(input.details || {})) {
      if (!Object.hasOwn(details, name) || fixed.test(name) || locked.includes(name)) continue;
      if (details[name] !== null && typeof details[name] === "object") continue;
      const text = String(value);
      if (typeof details[name] === "number") {
        if (text.trim() === "" || !Number.isFinite(Number(text))) return { status:400, error:name + " must be a number." };
        details[name] = Number(text);
      } else if (typeof details[name] === "boolean") details[name] = text === "true";
      else details[name] = text;
    }
    if (record.module === "registration" && details.totalPrice) {
      const invalid = priceError(details);
      if (invalid) return { status:400, error:invalid };
      Object.assign(details, priceFields(details));
    }
    record.notes = match[1] + JSON.stringify(details);
    if (record.module === "registration") {
      record.title = String(details.name || record.title).slice(0, 140);
      record.contact = [details.mobile, details.email].filter(Boolean).join(" · ").slice(0, 160);
      record.amount = details.basicPrice
        ? ("₹" + (details.totalPrice || details.basicPrice) + (details.bookingAmount ? " · booking ₹" + details.bookingAmount : "")).slice(0, 80)
        : record.amount;
    }
  } else if (typeof input.notes === "string") record.notes = input.notes.trim();
  if (record.notes.length > 4000) return { status:400, error:"The details are too long to save." };

  // Keep the linked plot in step with the booking.
  if (record.module === "registration" && match) {
    const plots = data.records.filter(item => item.module === "plot-management");
    const plot = plots.find(item => String(item.notes || "").includes('"registrationId":"' + record.id + '"'));
    if (plot) {
      const changes = prepareRegistrationPlot(record, existing, plot, plots, "");
      if (changes.error) return { status:changes.status || 400, error:changes.error };
      record.notes = changes.notes;
      data.records[data.records.indexOf(plot)] = { ...plot, status:changes.plotStatus, notes:changes.plotNotes, updatedAt:record.updatedAt };
    }
  }
  data.records[index] = record;
  data.activity.unshift({ id:randomBytes(10).toString("hex"), action:"Admin edit", module:record.module, title:record.title,
    reference:record.reference, status:record.status, by:session.name, at:record.updatedAt });
  data.activity = data.activity.slice(0, 1000);
  return { record };
}

async function handleAdminCenter(request, response, pathname, session, services) {
  const { send, readBody, readDatabase, writeDatabase, serializeDatabaseMutation } = services;
  if (!services.isAdmin(session)) return send(response, 403, { error:"Only the administrator can open the Admin section." });
  const state = () => ({ unlocked:isUnlocked(session), until:session.editUntil || 0 });
  if (pathname === "/api/admin-center/status") return send(response, 200, state());
  if (request.method !== "POST") return send(response, 404, { error:"API route not found." });
  if (pathname === "/api/admin-center/lock") {
    session.editUntil = 0;
    return send(response, 200, state());
  }
  if (pathname === "/api/admin-center/unlock") {
    const { password } = await readBody(request);
    const failure = checkEditPassword(session.username, password);
    if (failure) return send(response, failure.status, { error:failure.error });
    session.editUntil = Date.now() + unlockMs;
    return send(response, 200, state());
  }
  if (!isUnlocked(session)) return send(response, 423, { error:"Enter the edit password first." });
  if (pathname === "/api/admin-center/sales") return services.handleSales(request, response);
  const input = await readBody(request);
  return serializeDatabaseMutation(async () => {
    const data = await readDatabase();
    if (pathname === "/api/admin-center/record") {
      const result = editRecord(data, input, session);
      if (result.error) return send(response, result.status, { error:result.error });
      await writeDatabase(data);
      return send(response, 200, result);
    }
    if (pathname === "/api/admin-center/user") {
      const user = data.users.find(item => item.username === input.username);
      if (!user || user.role === "Sales Agent") return send(response, 404, { error:"Login account not found." });
      const name = String(input.name || "").trim().slice(0, 140);
      if (!name) return send(response, 400, { error:"The name cannot be empty." });
      user.name = name;
      if (input.password) {
        if (services.isAdmin(user)) return send(response, 400, { error:"Administrators change their own password from Change Password." });
        const password = String(input.password);
        if (!services.validPassword(password)) return send(response, 400, { error:"Use at least 8 characters with uppercase, lowercase, and a number." });
        const fresh = services.createUser({ username:user.username, name, password, role:user.role });
        user.salt = fresh.salt;
        user.passwordHash = fresh.passwordHash;
        services.signOut(user.username);
      }
      await writeDatabase(data);
      return send(response, 200, { ok:true });
    }
    return send(response, 404, { error:"API route not found." });
  });
}

return { handleAdminCenter };

}
