// Keeps associate passwords readable for the administrator, encrypted with AES-256-GCM.
// The key comes from JIGYASA_PASSWORD_KEY, or from password.key beside the database.
// Keep that key private and back it up together with data.json.
const { createCipheriv, createDecipheriv, createHash, randomBytes } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");

const keyPath = path.join(
  process.env.JIGYASA_DATA_PATH ? path.dirname(process.env.JIGYASA_DATA_PATH) : __dirname,
  "password.key",
);

function key() {
  if (process.env.JIGYASA_PASSWORD_KEY) return createHash("sha256").update(process.env.JIGYASA_PASSWORD_KEY).digest();
  try {
    writeFileSync(keyPath, randomBytes(32).toString("hex"), { flag:"wx", mode:0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  return Buffer.from(readFileSync(keyPath,"utf8").trim(),"hex");
}

function seal(password) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(String(password),"utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map(part => part.toString("base64")).join(".");
}

function open(sealed) {
  if (!sealed) return null;
  try {
    const [iv, tag, body] = sealed.split(".").map(part => Buffer.from(part,"base64"));
    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

module.exports = { seal, open };
