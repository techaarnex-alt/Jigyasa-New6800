// Signed-in users. Kept in a file beside the database, so a restart or a new deploy does not
// sign everyone out. Only a hash of each sign-in token is stored, never the token itself.
const { createHash } = require("node:crypto");
const { readFileSync, statSync, writeFileSync, renameSync } = require("node:fs");

const tokenKey = (token) => (token ? createHash("sha256").update(token).digest("hex") : "");

class SessionStore extends Map {
  constructor(file) {
    super();
    this.file = file;
    this.stamp = 0;
    this.sync();
  }
  // Picks up sign-ins and sign-outs saved by another process of the same site.
  sync() {
    let stamp, saved;
    try {
      stamp = statSync(this.file).mtimeMs;
      if (stamp === this.stamp) return;
      saved = JSON.parse(readFileSync(this.file, "utf8"));
    } catch {
      return;
    }
    this.stamp = stamp;
    for (const key of [...this.keys()]) if (!saved[key]) super.delete(key);
    // An existing session object also holds unlocked edits, so it is updated and not replaced.
    for (const [key, session] of Object.entries(saved)) super.set(key, Object.assign(super.get(key) || {}, session));
  }
  save() {
    const saved = {};
    for (const [key, { username, name, role, expiresAt }] of this)
      if (expiresAt > Date.now()) saved[key] = { username, name, role, expiresAt };
    try {
      const temporary = `${this.file}.${process.pid}.tmp`;
      writeFileSync(temporary, JSON.stringify(saved), { mode: 0o600 });
      renameSync(temporary, this.file);
      this.stamp = statSync(this.file).mtimeMs;
    } catch (error) {
      console.error("Sign-ins could not be saved:", error.message);
    }
  }
  set(key, session) {
    if (!this.file) return super.set(key, session);
    this.sync();
    super.set(key, session);
    this.save();
    return this;
  }
  delete(key) {
    const removed = super.delete(key);
    if (removed) this.save();
    return removed;
  }
}

module.exports = { SessionStore, tokenKey };
