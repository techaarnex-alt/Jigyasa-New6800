import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let vite, state, incomeData, navigation;
before(async () => {
  globalThis.localStorage = { getItem: () => null };
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  ({ state } = await vite.ssrLoadModule("/components/software/state.js"));
  ({ incomeData } = await vite.ssrLoadModule("/components/software/IncomeReport.jsx"));
  navigation = await vite.ssrLoadModule("/components/software/navigation.js");
});
after(async () => {
  await vite?.close();
  delete globalThis.localStorage;
});
const plot = (number, values) => ({ id: "p" + number, module: "plot-management", title: number, notes: "PLOT_MANAGEMENT:" + JSON.stringify({ entity: "plot", project: "Park", block: "A", number, area: "1000", rate: "100", status: "Booked", commissionSource: "sales", ...values }) });

test("net income takes off company cost and the commission saved in Partner Management", () => {
  state.records = [
    plot("1", { companyRate: "40", saleValue: "100000" }),
    plot("2", { status: "Sold" }),
    plot("3", { companyRate: "40" }),
    plot("4", { status: "Available", companyRate: "40" }),
    { id: "r1", module: "registration", title: "Buyer", notes: "REGISTRATION_FORM:" + JSON.stringify({ project: "Park", block: "A", plotNumber: "1", name: "Buyer", basicPrice: "100000", totalPrice: "115000", bookingDate: "2026-12-01" }) },
  ];
  const sale = (plotNumber, earned, status) => ({ project: "Park", block: "A", plotNumber, earned, status, agentName: "Shivam" });
  const { rows, total, work, noCost } = incomeData({ assignments: [sale("1", 1100000, "Approved"), sale("3", 900000, "Cancelled")] });
  assert.equal(rows.length, 1);
  assert.deepEqual(total, { booked: 2, sold: 1, sale: 315000, cost: 80000, commission: 11000, income: 224000 });
  assert.equal(noCost, 1);
  assert.deepEqual(work.map((row) => [row.plot, row.partner, row.commission]), [["1", "Shivam", 11000]]);
});

test("Reports menu is gone; the pending list shows only when it has saved entries", () => {
  state.user = { role: "Administrator" };
  const account = () => navigation.navigationItems().find((item) => item.label === "Account").modules.map((item) => item.id);
  assert.equal(navigation.navigationItems().some((item) => item.label === "Reports"), false);
  assert.ok(account().includes("report") && !account().includes("pending-balance-report"));
  state.records = [{ id: "x", module: "pending-balance-report", title: "Old entry" }];
  assert.ok(account().includes("pending-balance-report"));
  state.user = { role: "Account" };
  assert.equal(navigation.permittedModule("report"), "dashboard");
});
