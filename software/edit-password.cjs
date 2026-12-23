const { scryptSync, timingSafeEqual } = require("node:crypto");

const salt = "jigyasa-admin-edit";
const expected = process.env.JIGYASA_ADMIN_EDIT_PASSWORD
  ? scryptSync(process.env.JIGYASA_ADMIN_EDIT_PASSWORD, salt, 64)
  : Buffer.from("d03944774210e6dbfc768ad73515d14de88e67669a68c11d19a554de45faf6e6bea5d6b730e4f3890287274185636e35fb6ac62cbbb8644a0418d5af5a57a982", "hex");
const unlockMs = 10 * 60 * 1000;
const attempts = new Map();

function checkEditPassword(username, password) {
  const now = Date.now();
  for (const [user, times] of attempts) {
    if (now - times.at(-1) >= unlockMs) attempts.delete(user);
  }
  const recent = (attempts.get(username) || []).filter(time => now - time < unlockMs);
  if (recent.length >= 5)
    return { status: 429, error: "Too many wrong passwords. Try again in 10 minutes." };
  if (typeof password !== "string" || password.length > 512 ||
      !timingSafeEqual(scryptSync(password, salt, 64), expected)) {
    attempts.set(username, [...recent, now]);
    return { status: 403, error: "Wrong edit password." };
  }
  attempts.delete(username);
  return null;
}

module.exports = { checkEditPassword, unlockMs };
