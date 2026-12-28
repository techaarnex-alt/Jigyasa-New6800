import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let vite, pageFor;
before(async () => {
  globalThis.localStorage = { getItem: () => null };
  vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  ({ pageFor } = await vite.ssrLoadModule("/components/software/Paged.jsx"));
});
after(async () => {
  await vite?.close();
  delete globalThis.localStorage;
});

test("the open page stays after saving or deleting one entry, and restarts after a filter", () => {
  assert.equal(pageFor(undefined, 45, 20), 0);
  assert.equal(pageFor({ page: 2, total: 45 }, 45, 20), 2);
  assert.equal(pageFor({ page: 2, total: 45 }, 46, 20), 2);
  assert.equal(pageFor({ page: 2, total: 41 }, 40, 20), 1);
  assert.equal(pageFor({ page: 2, total: 45 }, 30, 20), 0);
  assert.equal(pageFor({ page: 0, total: 1 }, 0, 20), 0);
});
