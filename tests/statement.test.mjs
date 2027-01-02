import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server, statement, receipt;
before(async () => {
  globalThis.localStorage = { getItem: () => null };
  server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  await server.ssrLoadModule("/components/software/state.js");
  statement = await server.ssrLoadModule("/components/software/statement.js");
  receipt = await server.ssrLoadModule("/components/software/receipt.js");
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
    { id: "1", mode: "Cheque", reference: "896201", bank: "PNB", bankDate: "2026-12-02", amount: 5000 },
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
    const record = { id: "booking", module: "registration", title: "Sample Buyer",
      receiptNo: "R-0", notes: "REGISTRATION_FORM:" + JSON.stringify(data), payments };
    statement.printStatement([record]);
    assert.match(html, /Payment description/);
    assert.match(html, /Cash.*R-0.*51,000<.*Booking amount.*Received/);
    assert.match(html, /Cheque\nCheque no.: 896201\nCheque date: 02\/12\/2026\nBank: PNB<.*R-1.*5,000<.*Payment received/);
    assert.match(html, /UPI\nUPI transaction ID: UPI123<.*R-2.*4,000</);
    assert.match(html, /RTGS\/NEFT\nUTR no.: NEFT123\nBank: SBI<.*R-3.*6,000</);
    assert.match(html, /Total received.*66,000<.*14,84,000</);
    statement.printStatement([{ ...record, payments: [] }]);
    assert.doesNotMatch(html, /Cheque|UTR|Bank:|>—</);

    const popup = { document: { open() {}, write(value) { html = value; }, close() {}, querySelector: () => ({ complete: false }) } };
    receipt.printReceipt(record, "", popup);
    const details = () => html.split("PAYMENT DETAILS")[1].split("<hr>")[0];
    assert.match(details(), /Payment Mode<\/dt><dd>Cash/);
    assert.doesNotMatch(details(), /Cheque|UTR|Bank|>—</);
    receipt.printReceipt(record, "1", popup);
    assert.match(details(), /Cheque no.<\/dt><dd>896201/);
    assert.match(details(), /Cheque date<\/dt><dd>02\/12\/2026/);
    assert.match(details(), /Bank<\/dt><dd>PNB/);
    assert.doesNotMatch(details(), /UPI|UTR|Branch|>—</);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
