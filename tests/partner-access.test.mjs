import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import sales from "../software/sales-commission.cjs";
import portalConfig from "../features/sales-commission/partner-portal.json" with { type: "json" };

let vite, state, navigation, renderApp, screen;
before(async () => {
  globalThis.localStorage = { getItem: () => null };
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  ({ state } = await vite.ssrLoadModule("/components/software/state.js"));
  navigation = await vite.ssrLoadModule("/components/software/navigation.js");
  ({ renderApp } = await vite.ssrLoadModule("/components/software/screens.jsx"));
  const { attachSurface } = await vite.ssrLoadModule("/components/software/surface.js");
  attachSurface({ setScreen: (content) => { screen = content; } });
});
after(async () => {
  await vite?.close();
  delete globalThis.localStorage;
});

test("new and reset partner accounts can open dashboard, overview, reports and password page", () => {
  for (const mustChangePassword of [true, false]) {
    state.user = { role: "Sales Agent", name: "Test Partner", mustChangePassword };
    for (const [destination, title] of [
      ["dashboard", "Sales Partner Dashboard"],
      ["sales-commission-overview", "Sales Partner Dashboard"],
      ["sales-commission-reports", "Sales &amp; Commission Reports"],
      ["change-password", "Change password"],
    ]) {
      state.active = navigation.permittedModule(destination);
      assert.equal(state.active, destination);
      renderApp();
      const html = renderToStaticMarkup(screen);
      assert.ok(html.includes(`<h1>${title}</h1>`), destination);
      assert.equal(html.includes('id="passwordForm"'), destination === "change-password");
    }
    assert.equal(navigation.permittedModule("sales-commission-settings"), "dashboard");
    assert.equal(navigation.permittedModule("sales-commission-create"), "dashboard");
  }
});

function fixture() {
  return {
    users: [{ username: "partner", role: "Sales Agent", salesMustChange: true }],
    records: [],
    salesCommission: {
      agents: [
        { id: "own", username: "partner", active: true },
        { id: "other", username: "other", active: true },
      ],
      tasks: [
        { id: "my-task", agentId: "own", status: "Pending" },
        { id: "other-task", agentId: "other", status: "Pending" },
      ],
      assignments: [], payments: [], audit: [], settings: {},
    },
  };
}

async function request(db, method = "GET", input) {
  let result;
  await sales.handleSales({ method, headers: {} }, {}, { username: "partner", role: "Sales Agent" }, {
    isAdmin: () => false,
    readDatabase: async () => db,
    writeDatabase: async () => {},
    readBody: async () => input,
    serializeDatabaseMutation: (action) => action(),
    send: (_, status, body) => { result = { status, body }; },
  });
  return result;
}

test("partner data loads before changing password and stays scoped to that account", async () => {
  const result = await request(fixture());
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.agents.map((agent) => agent.id), ["own"]);
  assert.deepEqual(result.body.tasks.map((task) => task.id), ["my-task"]);
  assert.equal(result.body.settings, undefined);
  assert.equal(result.body.audit, undefined);
});

test("partner can update their task before changing password, with ownership checks intact", async () => {
  const db = fixture();
  assert.equal((await request(db, "POST", { action: "task-status", id: "my-task", status: "Done" })).status, 200);
  assert.equal(db.salesCommission.tasks[0].status, "Done");
  assert.equal((await request(db, "POST", { action: "task-status", id: "other-task", status: "Done" })).status, 404);
  assert.equal((await request(db, "POST", { action: "settings" })).status, 403);
});

test("inactive or missing partner accounts still cannot access sales data", async () => {
  const db = fixture();
  db.salesCommission.agents[0].active = false;
  assert.equal((await request(db)).status, 403);
  assert.equal((await request(db, "POST", { action: "task-status", id: "my-task", status: "Done" })).status, 403);
  db.salesCommission.agents[0].active = true;
  db.users = [];
  assert.equal((await request(db)).status, 403);
});

test("all partner business sections are reachable and individually permission controlled", () => {
  state.user = { role:"Sales Agent",name:"Portal Partner" };
  for (const section of Object.keys(portalConfig.sections)) {
    const id = "sales-commission-" + section;
    assert.equal(navigation.permittedModule(id),id);
    state.active = id;
    renderApp();
    const html = renderToStaticMarkup(screen);
    assert.ok(html.includes(portalConfig.sections[section].replaceAll('&','&amp;')));
    assert.ok(html.includes(`data-module="${id}" aria-current="page"`));
    assert.equal((html.match(/aria-current="page"/g) || []).length,1);
  }
  state.user.permissions = ['profile'];
  assert.equal(navigation.permittedModule('sales-commission-profile'),'sales-commission-profile');
  assert.equal(navigation.permittedModule('sales-commission-leads'),'dashboard');
  assert.equal(navigation.permittedModule('sales-commission-reports'),'dashboard');
  state.user = { role:'Admin' };
  assert.equal(navigation.permittedModule('sales-commission-portal-control'),'sales-commission-portal-control');
});

test("an open partner account shows the partner's menu, blocks changes and restores the admin", async () => {
  const view = await vite.ssrLoadModule("/components/software/partnerView.js");
  const { openPartnerAccount } = navigation;
  globalThis.window = { location: { hash: "#sales-commission-agents", pathname: "/software/" }, history: { pushState() {} }, scrollTo() {} };
  try {
    const admin = { role: "Administrator", name: "Admin" };
    state.user = admin;
    state.active = "sales-commission-agents";
    await openPartnerAccount("SA-1", async (url) => {
      assert.equal(url, "/api/sales-commission?viewAs=SA-1");
      return { agents: [{ id: "SA-1", name: "Test Partner", username: "TP1" }], portal: { permissions: ["leads"] } };
    });
    const html = renderToStaticMarkup(screen);
    assert.ok(html.includes("You are viewing Test Partner"));
    assert.ok(html.includes('data-action="admin-partner-commission"'));
    assert.ok(html.includes('data-module="sales-commission-leads"'));
    assert.ok(!html.includes('data-module="sales-commission-wallet"'));
    assert.ok(!html.includes('data-action="logout"'));
    assert.equal(navigation.permittedModule("change-password"), "dashboard");
    const post = (action) => ({ method: "POST", body: JSON.stringify({ action }) });
    assert.equal(view.partnerRequest("/api/sales-commission"), "/api/sales-commission?viewAs=SA-1");
    assert.equal(view.partnerRequest("/api/sales-commission", post("portal-file")), "/api/sales-commission");
    assert.throws(() => view.partnerRequest("/api/sales-commission", post("portal-save")), /Go back to admin/);
    assert.throws(() => view.partnerRequest("/api/password", post()), /Go back to admin/);
    navigation.closePartnerAccount();
    assert.equal(state.user, admin);
    assert.equal(state.active, "sales-commission-agents");
    assert.equal(view.viewingPartner(), false);
    await openPartnerAccount("SA-1", async () => ({
      agents: [{ id: "SA-1", name: "Test Partner", username: "TP1" }],
      portal: { permissions: ["leads"] },
    }));
    navigation.closePartnerAccount({ commission: true });
    assert.equal(state.user, admin);
    assert.equal(state.active, "sales-commission-agents");
    assert.equal(state.selectedId, "SA-1");
    assert.equal(view.viewingPartner(), false);
  } finally {
    state.viewAs = null;
    delete globalThis.window;
  }
});
