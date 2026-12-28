import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { randomBytes } from "node:crypto";
import credentials from "../software/partner-credentials.cjs";

let directory, serve, adminToken;
const previousDataPath = process.env.JIGYASA_DATA_PATH;
const previousKey = process.env.JIGYASA_PASSWORD_KEY;

async function api(url, body, token = adminToken) {
  const request = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
  Object.assign(request, { url, method: body ? "POST" : "GET", headers: { authorization: `Bearer ${token || ""}` } });
  let status, result;
  await serve(request, {
    writeHead(code) { status = code; },
    end(text) { result = JSON.parse(text); },
  }, () => { throw new Error("Unexpected route"); });
  return { status, body: result };
}

before(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "jigyasa-partner-test-"));
  process.env.JIGYASA_DATA_PATH = path.join(directory, "data.json");
  process.env.JIGYASA_PASSWORD_KEY = randomBytes(32).toString("hex");
  ({ default: serve } = await import("../software/server.cjs"));
  const setup = await api("/api/setup", { username: "testadmin", name: "Test Admin", password: "TestAdmin1234" });
  assert.equal(setup.status, 201);
  adminToken = setup.body.token;
});

after(async () => {
  if (previousDataPath === undefined) delete process.env.JIGYASA_DATA_PATH;
  else process.env.JIGYASA_DATA_PATH = previousDataPath;
  if (previousKey === undefined) delete process.env.JIGYASA_PASSWORD_KEY;
  else process.env.JIGYASA_PASSWORD_KEY = previousKey;
  if (directory) await rm(directory, { recursive: true, force: true });
});

test("credentials use first and last name initials and normalized mobile", () => {
  assert.deepEqual(credentials.partnerCredentials(" Shivam   Yadav ", "9876545604"), { username: "SY5604", password: "9876545604" });
  assert.deepEqual(credentials.partnerCredentials("Shivam Kumar Yadav", "+91 98765 45604"), { username: "SY5604", password: "9876545604" });
  assert.equal(credentials.partnerCredentials("Shivam", "9876545604").username, "S5604");
  assert.throws(() => credentials.partnerCredentials("123", "9876545604"));
  for (const mobile of ["1234", "1234567890", "9876545604abc", ""]) {
    assert.throws(() => credentials.partnerCredentials("Shivam Yadav", mobile));
  }
});

test("sales partner creation generates credentials and mobile password signs in", async () => {
  const input = { action: "create-agent", name: "Shivam Yadav", mobile: "9876545604", joined: "2026-12-28", username: "ignored", password: "IgnoredPassword123" };
  const created = await api("/api/sales-commission", input);
  assert.equal(created.status, 200);
  assert.deepEqual(created.body.credential, { username: "SY5604", password: "9876545604" });
  for (const username of ["SY5604", "sy5604"]) {
    const login = await api("/api/login", { username, password: "9876545604", accessType: "Sales Agent" });
    assert.equal(login.status, 200);
    assert.equal((await api("/api/sales-commission", undefined, login.body.token)).status, 200);
  }
  assert.equal((await api("/api/sales-commission", { ...input, mobile: "8765435604" })).status, 409);
  assert.equal((await api("/api/sales-commission", { ...input, mobile: "1234" })).status, 400);
  const db = JSON.parse(await readFile(path.join(directory, "data.json"), "utf8"));
  const account = db.users.find((user) => user.username === "SY5604");
  assert.ok(account.passwordHash);
  assert.equal(account.password, undefined);
  const partner = db.salesCommission.agents.find((agent) => agent.username === "SY5604");
  const revealed = await api("/api/sales-commission", { action: "reveal-password", id: partner.id });
  assert.equal(revealed.body.credential.password, "9876545604");
});

test("partner profile form also generates and saves the login ID", async () => {
  const record = {
    module: "partner-management", title: "Rakesh Sharma", contact: "9876543210",
    notes: 'PARTNER_FORM:{"name":"Rakesh Sharma","mobile":"9876543210","loginId":"ignored"}',
  };
  const created = await api("/api/partners", { record });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.username, "RS3210");
  assert.equal(JSON.parse(created.body.record.notes.slice("PARTNER_FORM:".length)).loginId, "RS3210");
  assert.equal((await api("/api/login", { username: "RS3210", password: "9876543210", accessType: "Partner" })).status, 200);
  assert.equal((await api("/api/partners", { record })).status, 409);
  assert.equal((await api("/api/partners", { record: { ...record, notes: 'PARTNER_FORM:{"mobile":"1234"}' } })).status, 400);
});

test("partners created from either admin form receive the business portal", async () => {
  for (const username of ['SY5604','RS3210']) {
    const login = await api('/api/login',{ username,password:username === 'SY5604' ? '9876545604' : '9876543210',accessType:'Partner' });
    assert.equal(login.status,200);
    const records = await api('/api/records',undefined,login.body.token);
    assert.equal(records.body.user.role,'Sales Agent');
    const result = await api('/api/sales-commission',undefined,login.body.token);
    assert.equal(result.status,200);
    assert.ok(result.body.portal.permissions.includes('leads'));
    assert.ok(result.body.portal.permissions.includes('wallet'));
  }
});
