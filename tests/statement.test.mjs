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
