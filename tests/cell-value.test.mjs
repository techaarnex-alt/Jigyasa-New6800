import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";

let vite, cells;
before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  cells = await vite.ssrLoadModule("/components/software/cellValue.jsx");
});
after(() => vite?.close());
const plain = (text) => text.replaceAll("\u00a0", " ");

test("dates read the same way everywhere and saved times are shown in Indian time", () => {
  assert.equal(plain(cells.showDate("2026-12-28")), "28 Dec 2026");
  assert.equal(plain(cells.showDate("2026-12-28T20:00:00.000Z")), "29 Dec 2026");
  assert.equal(plain(cells.showDateTime("2026-12-28T07:40:00.000Z")), "28 Dec 2026, 1:10 pm");
  assert.equal(plain(cells.showDateTime("2026-12-28T00:05")), "28 Dec 2026, 12:05 am");
  assert.equal(plain(cells.showMonth("2026-12")), "Dec 2026");
  assert.equal(cells.showDate(""), "");
  assert.equal(cells.showDate("not a date"), "not a date");
});

test("table cells keep ordinary text and split partner names from their ID", () => {
  assert.equal(cells.cellValue("Sant Vihar"), "Sant Vihar");
  assert.equal(cells.cellValue(0), 0);
  const html = renderToStaticMarkup(cells.cellValue("Shivam & Sons (SA-00001)"));
  assert.ok(html.includes("<strong>Shivam &amp; Sons</strong>") && html.includes("<small>SA-00001</small>"));
  assert.ok(renderToStaticMarkup(cells.cellValue("d2475b31-a90a-4780-bdf7-fa2979569a6d")).endsWith(">D2475B31</span>"));
});
