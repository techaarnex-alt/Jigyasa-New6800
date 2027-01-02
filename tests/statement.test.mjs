import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server, statement;
before(async () => {
  globalThis.localStorage = { getItem: () => null };
  server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  await server.ssrLoadModule("/components/software/state.js");
  statement = await server.ssrLoadModule("/components/software/statement.js");
});
after(async () => {
  await server?.close();
  delete globalThis.localStorage;
});

test("each payment shows the balance left after it, and undated money gets its own line", () => {
  const rows = statement.statementRows({
    total: 100000, earlier: 5000,
    rows: [
      { id: "", date: "2026-12-01", amount: 10000, paidTotal: 10000, mode: "Cash" },
      { id: "a", date: "2026-12-10", amount: 20000.5, paidTotal: 35000.5, mode: "UPI", reference: "T1" },
      { id: "b", date: "2026-12-20", amount: 64999.5, paidTotal: 100000, mode: "Cash" },
    ],
  });
  assert.deepEqual(rows.map((row) => [row.amount, row.balance]), [[10000, 90000], [5000, 85000], [20000.5, 64999.5], [64999.5, 0]]);
  assert.equal(rows[1].date, undefined);
  assert.equal(statement.statementRows({ total: 0, earlier: 0, rows: [{ id: "a", amount: 5, paidTotal: 5 }] })[0].balance, null);
});

test("the printable client statement labels cash, cheque, UPI and transfer on the same ledger", () => {
  const payments = [
    { id: "1", mode: "Cheque", reference: "896201", bank: "PNB", amount: 5000 },
    { id: "2", mode: "UPI", reference: "UPI123", amount: 4000 },
    { id: "3", mode: "RTGS/NEFT", reference: "NEFT123", bank: "SBI", amount: 6000 },
  ].map((payment) => ({ ...payment, date: "2026-12-03", receiptNo: "R-" + payment.id }));
  const data = { name: "Sample Buyer", project: "Sample Project", plotNumber: "5",
    bookingDate: "2026-12-01", paymentMode: "Cash", bookingAmount: "51000", totalPrice: "1550000" };
  let html;
  const previousWindow = globalThis.window;
  globalThis.window = { location: { origin: "http://localhost" }, open: () => ({
    document: { open() {}, write(value) { html = value; }, close() {}, querySelector: () => ({ complete: true }) },
    focus() {}, print() {}, close() {},
  }) };
  try {
    statement.printStatement([{ id: "booking", module: "registration", title: "Sample Buyer",
      receiptNo: "R-0", notes: "REGISTRATION_FORM:" + JSON.stringify(data), payments }]);
    assert.match(html, /Payment description/);
    assert.match(html, /Cash.*R-0.*51,000<.*Booking amount.*Received/);
    assert.match(html, /Cheque.*896201.*PNB.*R-1.*5,000<.*Payment received/);
    assert.match(html, /UPI.*UPI123.*R-2.*4,000</);
    assert.match(html, /RTGS\/NEFT.*NEFT123.*SBI.*R-3.*6,000</);
    assert.match(html, /Total received.*66,000<.*14,84,000</);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
