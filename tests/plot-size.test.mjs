import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import inventory from "../features/erp-core/plot-inventory.js";
import { createAmountEditService } from "../features/erp-core/amount-edit.js";

let server, sizes, management;
before(async () => {
  globalThis.localStorage = { getItem: () => null };
  server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  await server.ssrLoadModule("/components/software/state.js");
  management = await server.ssrLoadModule("/components/software/PlotManagement.jsx");
  sizes = await server.ssrLoadModule("/components/software/plotSize.js");
});
after(async () => {
  await server?.close();
  delete globalThis.localStorage;
});

const { amountChanged } = createAmountEditService({ randomBytes: () => "", checkEditPassword: () => null });
const project = { id: "p", module: "plot-management", title: "Park", notes: 'PLOT_MANAGEMENT:{"entity":"project","name":"Park"}' };
const plot = (details) => ({
  id: "1", module: "plot-management", title: "7", contact: "Park", reference: "", status: "Booked", amount: details.rate ? "₹1,10,000" : "",
  notes: "PLOT_MANAGEMENT:" + JSON.stringify({ entity: "plot", project: "Park", block: "", number: "7", status: "Booked", ...details }),
});
const save = (record, size) => {
  const result = inventory.preparePlotInventory([sizes.resizedPlot(record, sizes.checkedSize(size))], [project, record]);
  assert.equal(result.error, undefined);
  const { input } = result.changes[0];
  return { input, saved: JSON.parse(input.notes.slice("PLOT_MANAGEMENT:".length)) };
};

test("a priced plot gets its new price, keeps its other details and still needs the edit password", async () => {
  const record = plot({ width: "25", height: "40", area: "1000", rate: "100", corner: "Yes", plc: "Yes", plcPercent: "10",
    basicValue: "100000", plcAmount: "10000", saleValue: "110000", registrationId: "B1", buyerName: "Asha", facing: "East" });
  const { input, saved } = save(record, { width: "30", height: "40", area: "1200" });
  assert.equal(saved.saleValue, "132000");
  assert.equal(input.amount, "₹1,32,000");
  assert.deepEqual([saved.registrationId, saved.buyerName, saved.facing, saved.status], ["B1", "Asha", "East", "Booked"]);
  assert.equal(await amountChanged(record, input), true);
});

test("a plot without a rate is resized without a password", async () => {
  const record = plot({ type: "PLOT" });
  const { input, saved } = save(record, { width: "20", height: "50", area: "" });
  assert.equal(saved.area, "1000");
  assert.equal(await amountChanged(record, input), false);
});

test("an irregular area is kept, and half-entered or impossible sizes are refused", () => {
  assert.deepEqual(sizes.checkedSize({ width: "25", height: "40", area: "960" }), { width: "25", height: "40", area: "960" });
  assert.equal(sizes.checkedSize({ width: "", height: "", area: "875.5" }).area, "875.5");
  for (const bad of [{ width: "25" }, { width: "-5", height: "10" }, { area: "0" }, { area: "-1" }])
    assert.throws(() => sizes.checkedSize(bad));
  assert.ok(management.savePlots);
});
