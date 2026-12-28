import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { summarize, money } from "../features/sales-commission/reports.js";

let vite, state, home, cards, sales;
before(async () => {
  globalThis.localStorage = { getItem: () => null };
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  ({ state } = await vite.ssrLoadModule("/components/software/state.js"));
  home = await vite.ssrLoadModule("/components/software/HomeScreens.jsx");
  cards = await vite.ssrLoadModule("/components/software/NumberCard.jsx");
  sales = await vite.ssrLoadModule("/components/software/SalesCommissionViews.jsx");
  state.user = { role: "Administrator" };
});
after(async () => {
  await vite?.close();
  delete globalThis.localStorage;
});
const booking = (id, name, mobile, plotNumber, extra) => ({ id, module: "registration", title: name, contact: mobile, notes: "REGISTRATION_FORM:" + JSON.stringify({ name, mobile, project: "Park", block: "A", plotNumber }), ...extra });

test("active buyers are counted once each, from bookings and buyer profiles", () => {
  state.records = [
    booking("1", "Asha", "9811111111", "1"), booking("2", "Asha", "9811111111", "2"),
    booking("3", "Gone", "9822222222", "3", { cancellation: { total: 1, paid: 0, settlements: [] } }),
    { id: "4", module: "customer-management", title: "Asha", contact: "+91 98111 11111", status: "Active" },
    { id: "5", module: "customer-management", title: "Ravi", contact: "9833333333", status: "Active" },
    { id: "6", module: "customer-management", title: "Old", contact: "9844444444", status: "Inactive" },
  ];
  assert.deepEqual(home.activeBuyers().map((item) => item.title), ["Asha", "Ravi"]);
});

test("follow-ups that said no are not due", () => {
  const list = ["Call pending", "Interested", "Not interested", "Follow up later", "Completed"].map((status) => ({ module: "follow-up", status }));
  assert.deepEqual(home.dueFollowUps(list).map((item) => item.status), ["Call pending", "Interested", "Follow up later"]);
});

test("a listed record says where it is kept and can be opened there", () => {
  const plot = { id: "p", module: "plot-management", title: "7", status: "Available", notes: "PLOT_MANAGEMENT:" + JSON.stringify({ entity: "plot", project: "Park", block: "A", number: "7" }) };
  const item = cards.numberItem(plot);
  assert.equal(item.title, "Plot 7");
  assert.equal(item.section, "Plot Management");
  assert.equal(typeof item.open, "function");
  state.user = { role: "Account" };
  assert.equal(cards.numberItem({ id: "i", module: "investor", title: "X" }).open, null);
  state.user = { role: "Administrator" };
});

test("the sales listed behind each partner figure add up to it", () => {
  const sale = (id, status, saleStatus, values) => ({ id, status, saleStatus, bookedDate: "2026-12-01", project: "Park", net: 0, received: 0, earned: 0, paid: 0, pending: 0, recovery: 0, ...values });
  const all = [
    sale("1", "Approved", "Sold", { net: 500, received: 300, earned: 50, paid: 20, pending: 30 }),
    sale("2", "Pending Approval", "Booked", { net: 700, received: 100, earned: 70, pending: 70 }),
    sale("3", "Rejected", "Booked", { net: 400, received: 40, earned: 40 }),
    sale("4", "Cancelled", "Cancelled", { net: 900, received: 90, earned: 90, paid: 10, recovery: 10 }),
  ];
  const total = summarize(all), list = sales.salesBehind(all);
  for (const field of ["totalBooked", "sold", "cancelled"]) assert.equal(list[field].length, total[field], field);
  const field = { revenue: "net", received: "received", generated: "earned", paid: "paid", pending: "pending", recovery: "recovery" };
  for (const name of Object.keys(field)) {
    const listed = list[name].map((item) => all.find((row) => row.id === item.key));
    assert.equal(listed.reduce((sum, row) => sum + row[field[name]], 0), total[name], name);
    assert.deepEqual(list[name].map((item) => item.value), listed.map((row) => money(row[field[name]])));
  }
});
