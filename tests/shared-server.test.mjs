import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createLocalErp } from "../features/local-storage/service.js";
import { filesToPack } from "../scripts/make-live.mjs";

const serve = fileURLToPath(new URL("../software/serve.cjs", import.meta.url));
let folder;
const running = [];
async function start(port) {
  const child = spawn(process.execPath, [serve], { env: { ...process.env, PORT: String(port), JIGYASA_DATA_PATH: path.join(folder, "store", "data.json") }, stdio: ["ignore", "pipe", "inherit"] });
  running.push(child);
  await new Promise((resolve, reject) => { child.stdout.once("data", resolve); child.once("exit", reject); });
  return { child, call: async (url, { token = "", body, headers = {} } = {}) => {
    const response = await fetch(`http://localhost:${port}${url}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}`, ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, ...(await response.json().catch(() => ({}))) };
  } };
}
const stop = (server) => new Promise((resolve) => { server.child.once("exit", resolve); server.child.kill(); });
const follow = (title, extra) => ({ module: "follow-up", title, contact: "9811111111", status: "Call pending", ...extra });

before(async () => { folder = await mkdtemp(path.join(tmpdir(), "jigyasa-shared-")); });
after(async () => {
  for (const child of running) child.kill();
  await rm(folder, { recursive: true, force: true });
});

test("one shared copy: changes reach every device, survive a restart and are never overwritten silently", async () => {
  let site = await start(45871);
  const status = await site.call("/api/setup-status");
  assert.equal(status.shared, true);
  assert.equal(status.setupRequired, true);
  const { token: office } = await site.call("/api/setup", { body: { username: "admin", name: "Admin", password: "AdminPassword123" } });
  await site.call("/api/users", { token: office, body: { username: "acc", name: "Accounts", password: "AccPassword123", role: "Account" } });
  const { token: phone } = await site.call("/api/login", { body: { username: "admin", password: "AdminPassword123" } });

  const first = await site.call("/api/changes", { token: phone });
  const { record } = await site.call("/api/records", { token: office, body: follow("रमेश को कॉल") });
  assert.notEqual((await site.call("/api/changes", { token: phone })).version, first.version);
  assert.equal((await site.call("/api/records", { token: phone })).records[0].title, "रमेश को कॉल");

  // Both devices open the record; the second save is stopped instead of undoing the first.
  const seen = { "X-Record-Version": record.updatedAt };
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal((await site.call("/api/records", { token: office, headers: seen, body: follow("Office", { id: record.id }) })).status, 200);
  assert.equal((await site.call("/api/records", { token: phone, headers: seen, body: follow("Phone", { id: record.id }) })).status, 409);
  assert.equal((await site.call("/api/records", { token: phone })).records[0].title, "Office");

  await stop(site);
  site = await start(45871);
  const other = await start(45872);
  assert.equal((await site.call("/api/records", { token: phone })).status, 200, "still signed in after a restart");
  // An old and a new process side by side, as during a deploy.
  await Promise.all(Array.from({ length: 20 }, (_, index) => (index % 2 ? site : other).call("/api/records", { token: office, body: follow("Call " + index) })));
  assert.equal((await site.call("/api/records", { token: office })).records.length, 21);
  await other.call("/api/logout", { token: phone, body: {} });
  assert.equal((await site.call("/api/records", { token: phone })).status, 401);
  assert.doesNotMatch(await readFile(path.join(folder, "store", "sessions.json"), "utf8"), new RegExp(office));
  assert.equal((await fetch("http://localhost:45871/%E0%A4%A")).status, 400);
  assert.equal((await site.call("/api/setup-status")).setupRequired, false);
  await stop(other);
  await stop(site);
});

test("data kept in a browser moves to the server with its logins and photos", async () => {
  let saved = null;
  const browser = createLocalErp({ storage: { load: async () => structuredClone(saved), save: async (value) => { saved = structuredClone(value); } }, lock: (action) => action() });
  const local = async (url, body, token = "") => (await browser.request(url, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}` }, ...(body ? { body: JSON.stringify(body) } : {}) })).json();
  const { token } = await local("/api/setup", { username: "owner", name: "Owner", password: "OwnerPassword123" });
  const { credential } = await local("/api/sales-commission", { action: "create-agent", name: "Shivam Yadav", mobile: "9876543210", joined: "2026-12-01" }, token);
  await local("/api/records", follow("From the browser"), token);
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const { id: photo } = await local("/api/payment-proofs", { image: "data:image/png;base64," + png }, token);
  const backup = await local("/api/storage/export", null, token);

  const site = await start(45873);
  const { token: admin } = await site.call("/api/login", { body: { username: "admin", password: "AdminPassword123" } });
  const { token: accounts } = await site.call("/api/login", { body: { username: "acc", password: "AccPassword123" } });
  assert.equal((await site.call("/api/storage/export", { token: accounts })).status, 403);
  assert.equal((await site.call("/api/storage/import", { token: accounts, body: backup })).status, 403);
  assert.equal((await site.call("/api/storage/import", { token: admin, body: { ...backup, format: "x" } })).status, 400);
  assert.equal((await site.call("/api/storage/import", { token: admin, body: backup })).recordCount, 1);
  assert.equal((await site.call("/api/records", { token: admin })).status, 401, "everyone signs in again");
  assert.ok((await readdir(path.join(folder, "store", "backups"))).some((file) => file.startsWith("before-restore-")));

  const { token: owner } = await site.call("/api/login", { body: { username: "owner", password: "OwnerPassword123" } });
  assert.equal((await site.call("/api/records", { token: owner })).records[0].title, "From the browser");
  assert.equal((await fetch(`http://localhost:45873/api/payment-proofs/${photo}`, { headers: { Authorization: `Bearer ${owner}` } })).status, 200);
  assert.equal((await site.call("/api/login", { body: { username: credential.username, password: credential.password, accessType: "Partner" } })).status, 200);
  assert.equal((await site.call("/api/password", { token: owner, body: { currentPassword: "OwnerPassword123", newPassword: "NewOwner12345" } })).status, 200);
  assert.equal((await site.call("/api/login", { body: { username: "owner", password: "NewOwner12345" } })).status, 200);

  // A server backup restores on the server too.
  const full = await site.call("/api/storage/export", { token: owner });
  assert.ok(full.paymentProofs[photo]);
  assert.equal((await site.call("/api/storage/import", { token: owner, body: full })).status, 200);

  for (let index = 0; index < 10; index += 1) assert.equal((await site.call("/api/login", { body: { username: "guess", password: "x" } })).status, 401);
  assert.equal((await site.call("/api/login", { body: { username: "guess", password: "x" } })).status, 429);
  await stop(site);
});

test("on Hostinger the data stays outside the folder that a deploy replaces", async () => {
  const app = path.join(folder, "home", "domains", "example.com", "hbuilds", "1", "nodejs", "software");
  await mkdir(app, { recursive: true });
  await writeFile(path.join(app, "serve.cjs"), await readFile(serve, "utf8"));
  await writeFile(path.join(app, "server.cjs"), "console.log(process.env.JIGYASA_DATA_PATH); process.exit(0);");
  const env = { ...process.env };
  delete env.JIGYASA_DATA_PATH;
  const child = spawn(process.execPath, [path.join(app, "serve.cjs")], { env });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  await new Promise((resolve) => child.once("close", resolve));
  assert.equal(output.trim(), path.join(folder, "home", "jigyasa-data", "data.json"));
});

test("the upload file never contains saved data or passwords", async () => {
  const project = path.join(folder, "project");
  await mkdir(path.join(project, "software", "backups"), { recursive: true });
  await mkdir(path.join(project, "software", "payment-proofs"));
  for (const file of ["index.html", ".env.local", "software/server.cjs", "software/data.json", "software/data.json.ab.tmp", "software/password.key", "software/sessions.json", "software/backups/data-1.json", "software/payment-proofs/a.png"])
    await writeFile(path.join(project, file), "x");
  assert.deepEqual(filesToPack(project).sort(), ["index.html", "software/server.cjs"]);
});
