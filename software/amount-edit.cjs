const { randomBytes } = require("node:crypto");
const { checkEditPassword } = require("./edit-password.cjs");

const amountFields = import("../features/staff-operations/amount-fields.js");
const amountEditMs = 5 * 60 * 1000;
const lockedMessage = "Select Edit amount and enter the password to change a saved amount.";

const legacyFields = {
  registration: "basicPrice",
  hr: "salary",
  investor: "investmentAmount",
  kisan: "dealingAmount",
  "plot-management": "rate",
};

function savedDetails(record) {
  const match = /^[A-Z_]+:{1,2}(\{[\s\S]*\})$/.exec(record.notes || "");
  if (!match) return {};
  try { return JSON.parse(match[1]) || {}; } catch { return {}; }
}

function amountKey(value, display = false) {
  const text = String(value ?? "").trim();
  const numeric = display && /^₹?[+-]?\d+(?:,\d+)*(?:\.\d+)?$/.test(text)
    ? text.replace(/^₹/, "").replaceAll(",", "")
    : text;
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(numeric);
  if (!match) return text;
  const whole = match[2].replace(/^0+/, "") || "0";
  const fraction = (match[3] || "").replace(/0+$/, "");
  const sign = match[1] === "-" && (whole !== "0" || fraction) ? "-" : "";
  return sign + whole + (fraction ? "." + fraction : "");
}

async function amountChanged(before, after) {
  if (!before) return false;
  if (amountKey(before.amount, true) !== amountKey(after.amount, true) ||
      amountKey(before.charges) !== amountKey(after.charges)) return true;
  const oldDetails = savedDetails(before);
  const newDetails = savedDetails(after);
  const { isAmountField } = await amountFields;
  return [...new Set([...Object.keys(oldDetails), ...Object.keys(newDetails)])].some(name => {
    if (!isAmountField(name)) return false;
    if (Object.hasOwn(oldDetails, name) && !Object.hasOwn(newDetails, name))
      return amountKey(oldDetails[name]) !== "";
    const previous = oldDetails[name] == null && (name === "amount" || name === legacyFields[before.module])
      ? amountKey(before.amount, true)
      : amountKey(oldDetails[name]);
    const next = amountKey(newDetails[name]);
    return previous !== next;
  });
}

function issueAmountGrant(session, scope, password) {
  const failure = checkEditPassword(session.username, password);
  if (failure) return failure;
  const token = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + amountEditMs;
  const grants = session.amountEditGrants ||= new Map();
  for (const [key, grant] of grants) if (grant.expiresAt <= Date.now()) grants.delete(key);
  grants.set(scope, { token, expiresAt });
  return { token, expiresAt };
}

function hasAmountGrant(session, scope, token) {
  const grant = session.amountEditGrants?.get(scope);
  return Boolean(grant && grant.expiresAt > Date.now() && grant.token === token);
}

function consumeAmountGrant(session, scope) {
  session.amountEditGrants?.delete(scope);
}

module.exports = { amountChanged, issueAmountGrant, hasAmountGrant, consumeAmountGrant, lockedMessage };
