import { useState } from "react";
import { byPlotNumber, PlotCard, plotCardStatuses, PlotLegend } from "./PlotCards.jsx";
import {
  plotProjects,
  plotData,
  plotRecords,
  plotBlocks,
  normalizePlotStatus,
  plotArea,
  plotTip,
  plcAmountText,
  emptyPlotList,
  plotViews,
  PlotOverview,
  ProjectForm,
  PlotList,
  BlockForm,
  PlotForm,
  PlotStatusList,
  plotTabs,
  plotFinancials,
  displayMoney,
  plotBlockOptions,
} from "./Plots.jsx";
import {
  asText,
  staffList,
  staffChild,
  staffText,
  replaceOptions,
} from "./viewProps.jsx";
import { api, showNotice } from "./session.js";
import { state } from "./state.js";
import { EditSizeButton } from "./PlotSizeDialog.jsx";
import { areaOfSides, checkedSize } from "./plotSize.js";
import { StaffLayout } from "./Layout.jsx";
import { renderApp } from "./screens.jsx";

const plcOf = (data) => {
  const { plcPercent, plcAmount } = plotFinancials(data);
  return { plcPercent, plcAmount };
};

// Every plot as a card, grouped by project and block. Clicking a card opens the plot for editing.
function Pictorial() {
  const [status, setStatus] = useState("");
  const [chosen, setChosen] = useState("");
  const plots = plotRecords().map((record) => {
    const data = plotData(record);
    return { ...data, id: record.id, block: data.block || "", status: normalizePlotStatus(data.status), ...plcOf(data), area: plotArea(data), tip: plotTip(data) };
  });
  const names = [
    ...new Set([
      ...plotProjects().map((record) => plotData(record).name || record.title),
      ...plots.map((plot) => plot.project).filter(Boolean),
    ]),
  ];
  if (!names.length)
    return emptyPlotList("Add a project to start the pictorial plot view.", "add-project", "Add project");
  const project = names.includes(chosen) ? chosen : "";
  const inProject = plots.filter((plot) => !project || plot.project === project);
  const counts = {};
  for (const plot of inProject) counts[plot.status] = (counts[plot.status] || 0) + 1;
  // Sold and Free are listed only while a plot still has that status, so no plot is ever unexplained.
  const statuses = plotCardStatuses.filter((name) => !["Sold", "Free"].includes(name) || counts[name] || name === status);
  return (
    <section className="panel plot-inventory">
      <div className="panel-head">
        <h2>Live plot inventory</h2>
        <div className="plot-inventory-filters">
          <select aria-label="Project" value={project} onChange={(event) => setChosen(event.target.value)}>
            <option value="">All projects</option>
            {names.map((name) => <option key={name}>{name}</option>)}
          </select>
          <select aria-label="Plot status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
      </div>
      <div className="panel-body">
        <PlotLegend counts={counts} statuses={statuses} />
        {names.filter((name) => !project || name === project).map((name) => {
          const own = plots.filter((plot) => plot.project === name);
          const blocks = [
            ...new Set([
              ...plotBlocks(name).map((record) => plotData(record).name || record.title),
              ...own.map((plot) => plot.block),
            ]),
          ];
          if (!blocks.length) blocks.push("");
          return (
            <section className="plot-inventory-project" key={name}>
              <div className="plot-inventory-head">
                <div>
                  <h3>{name}</h3>
                  <span className="hint">{own.length} {own.length === 1 ? "plot" : "plots"}</span>
                </div>
                <button type="button" className="btn btn-soft btn-small" data-action="plot-view" data-view="add-block" data-project={name}>
                  Add block
                </button>
              </div>
              {blocks.map((block) => {
                const shown = own
                  .filter((plot) => plot.block === block && (!status || plot.status === status))
                  .sort(byPlotNumber);
                return (
                  <div className="plot-inventory-block" key={block}>
                    <div className="plot-inventory-head">
                      <strong>{!block ? "Plots without a block" : /block/i.test(block) ? block : "Block " + block}</strong>
                      <button type="button" className="btn btn-gold btn-small" data-action="plot-view" data-view="add-plot" data-project={name} data-block={block}>
                        Add plot
                      </button>
                    </div>
                    {shown.length ? (
                      <div className="pb-plots">
                        {shown.map((plot) => (
                          <div className="plot-card-cell" key={plot.id}>
                          <PlotCard
                            project={name}
                            block={block}
                            number={plot.number}
                            area={plot.area}
                            plot={plot}
                            status={plot.status}
                            title={plot.tip}
                            aria-label={"Edit " + plot.tip}
                            data-action="plot-edit"
                            data-id={plot.id}
                            data-entity="plot"
                          />
                          <EditSizeButton id={plot.id} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="hint">{status ? "No " + status.toLowerCase() + " plots here." : "No plots added yet."}</p>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </section>
  );
}

// The rate for a corner plot printed on the allotment letter (10% of BSP). It can be changed for each plot.
const cornerPlcPercent = "10";

function PlotManagement() {
  if (!plotViews.some(([view]) => view === state.plotView))
    state.plotView = "overview";
  let content = "";
  if (state.plotView === "overview") content = <><PlotOverview /><Pictorial /></>;
  if (state.plotView === "pictorial") content = <Pictorial />;
  if (state.plotView === "add-project") content = <ProjectForm />;
  if (state.plotView === "view-project") content = <PlotList kind="project" />;
  if (state.plotView === "add-block") content = <BlockForm />;
  if (state.plotView === "view-block") content = <PlotList kind="block" />;
  if (state.plotView === "create-single") content = <PlotForm single={true} />;
  if (state.plotView === "add-plot") content = <PlotForm single={false} />;
  if (
    ["available", "booked", "hold", "cancelled"].includes(
      state.plotView,
    )
  )
    content = <PlotStatusList status={state.plotView} />;
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">PLOT MANAGEMENT</div>
          <h1>Plot Management</h1>
          <p className="hint">
            Set up projects, blocks, and plots, then keep every plot’s
            availability status up to date.
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-outline"
            data-action="plot-view"
            data-view="pictorial"
          >
            Plot pictorial
          </button>
          <button
            className="btn btn-gold"
            data-action="plot-view"
            data-view="add-plot"
          >
            Add plot
          </button>
        </div>
      </section>
      {staffChild(plotTabs())}
      {staffChild(content)}
    </StaffLayout>
  );
}

function expandPlotNumbers(seed, count) {
  if (count <= 1) return [seed];
  const match = String(seed)
    .trim()
    .match(/^(.*?)(\d+)$/);
  if (!match)
    return Array.from({ length: count }, (_, index) =>
      index ? `${seed}-${index + 1}` : seed,
    );
  const prefix = match[1],
    first = BigInt(match[2]),
    width = match[2].length;
  return Array.from(
    { length: count },
    (_, index) => `${prefix}${String(first + BigInt(index)).padStart(width, "0")}`,
  );
}

function plotQuantity(value, defaultValue = 1) {
  if (value === "" || value == null) return defaultValue;
  const quantity = Number(value);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100)
    throw new Error("Enter a whole number from 1 to 100 for the plot count.");
  return quantity;
}

function initialPlots(project, block, quantity) {
  return Array.from({ length: quantity }, (_, index) => ({
    entity: "plot", project, block, number: String(index + 1),
    type: "PLOT", quantity: "1", status: "Available",
  }));
}

async function savePlotInventory(entries) {
  const { records } = await api("/api/plot-inventory", {
    method: "POST",
    body: JSON.stringify({ entries }),
  });
  for (const record of records) {
    const index = state.records.findIndex((item) => item.id === record.id);
    if (index >= 0) state.records[index] = record;
    else state.records.unshift(record);
  }
}

async function savePlotProject() {
  const form = document.getElementById("plotProjectForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const name = raw.name.trim();
  const quantity = raw.id ? 0 : plotQuantity(raw.quantity, 0);
  await savePlotInventory([
    { id: raw.id, entity: "project", name, notes: raw.notes },
    ...initialPlots(name, "", quantity),
  ]);
  state.selectedId = "";
  state.plotContext = { project: name, block: "" };
  state.plotView = "view-project";
  state.plotSearch = "";
  renderApp();
  showNotice(
    raw.id
      ? "Project updated and shown below."
      : quantity
        ? `Project saved with ${quantity} available plot${quantity === 1 ? "" : "s"}.`
        : "Project saved. You can add plots directly or create a block.",
  );
}

async function savePlotBlock() {
  const form = document.getElementById("plotBlockForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const name = raw.name.trim();
  const plots = raw.id ? [] : buildBatchPlots(raw, raw.project, name);
  await savePlotInventory([
    { id: raw.id, entity: "block", project: raw.project, name, description: raw.description },
    ...plots,
  ]);
  state.selectedId = "";
  state.plotContext = { project: raw.project, block: "" };
  state.plotView = "view-block";
  state.plotSearch = raw.project;
  renderApp();
  showNotice(
    raw.id
      ? "Block updated and shown below."
      : plots.length
        ? `Block saved with ${plots.length} plot${plots.length === 1 ? "" : "s"}.`
        : "Block saved. Use Add plot beside the block to continue.",
  );
}

function buildBatchPlots(raw, project, block) {
  if (raw.quantity === "0") return [];
  const projectNames = plotProjects().map((record) => plotData(record).name || record.title);
  const savedProject = projectNames.find((name) => name.toLowerCase() === project.toLowerCase()) || project;
  const blockNames = plotBlocks(savedProject).map((record) => plotData(record).name || record.title);
  const savedBlock = blockNames.find((name) => name.toLowerCase() === block.toLowerCase()) || block;
  const quantity = plotQuantity(raw.quantity, 0);
  const available = raw.availableCount === "" || raw.availableCount == null ? quantity : Number(raw.availableCount);
  if (!Number.isInteger(available) || available < 0 || available > quantity)
    throw new Error(`Available plots must be a whole number from 0 to ${quantity}.`);
  const shared = { ...raw, id: "", project: savedProject, block: savedBlock, notes: raw.plotNotes };
  // The first plot numbers are available; the rest take the chosen status and buyer.
  const free = { ...shared, status: "Available", buyerName: "", buyerMobile: "", bookingAmount: "", bookingDate: "", paymentStatus: "" };
  return [
    ...buildPlotEntries(free, quantity).slice(0, available),
    ...(available < quantity ? buildPlotEntries({ ...shared, status: raw.plotStatus }, quantity).slice(available) : []),
  ];
}

function buildPlotEntries(raw, quantity) {
  if (!quantity) return [];
  const { width, height, area } = checkedSize(raw);
  if (raw.corner === "Yes" && !(raw.plc === "Yes" && Number(raw.plcPercent) > 0))
    throw new Error("Enter the PLC percentage for the corner plot.");
  const status = normalizePlotStatus(raw.status);
  if (
    ["Booked", "Sold"].includes(status) &&
    !String(raw.buyerName || "").trim()
  )
    throw new Error("Enter the buyer name for a booked or sold plot.");
  const existing = plotRecords();
  const block = raw.block || "";
  let firstNumber = String(raw.number || "").trim();
  if (!firstNumber) {
    if (raw.id || raw.single === "true") throw new Error("Enter a plot number.");
    let lastNumber = 0n;
    for (const record of existing) {
      const plot = plotData(record);
      if (plot.project !== raw.project || (plot.block || "") !== block || !/^\d+$/.test(String(plot.number))) continue;
      const number = BigInt(plot.number);
      if (number > lastNumber) lastNumber = number;
    }
    firstNumber = String(lastNumber + 1n);
  }
  const numbers = expandPlotNumbers(firstNumber, quantity);
  const previous = raw.id
    ? plotData(existing.find((record) => record.id === raw.id))
    : {};
  const financial = plotFinancials({
    ...raw,
    area,
    commissionSource: previous.commissionSource,
  });
  return numbers.map((number) => ({
    id: raw.id,
    entity: "plot",
    project: raw.project,
    block,
    number,
    width,
    height,
    area,
    type: raw.type,
    facing: String(raw.facing || "").trim(),
    quantity: "1",
    rate: raw.rate,
    corner: raw.corner || "No",
    plc: raw.plc,
    plcPercent: raw.plc === "Yes" ? raw.plcPercent || "0" : "0",
    companyRate: raw.companyRate,
    partnerId: raw.partnerId || "",
    partnerPercent: raw.partnerPercent || "0",
    buyerName: raw.buyerName || "",
    buyerMobile: raw.buyerMobile || "",
    bookingAmount: raw.bookingAmount || "",
    bookingDate: raw.bookingDate || "",
    paymentStatus: raw.paymentStatus || "Not applicable",
    basicValue: String(financial.basicValue),
    plcAmount: String(financial.plcAmount),
    saleValue: String(financial.saleValue),
    companyValue: String(financial.companyValue),
    partnerCommission: String(financial.partnerCommission),
    netMargin: String(financial.netMargin),
    status,
    notes: raw.notes || "",
  }));
}

async function savePlots() {
  const form = document.getElementById("plotForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const editing = Boolean(raw.id);
  const quantity = editing || raw.single === "true" ? 1 : plotQuantity(raw.quantity);
  const plots = buildPlotEntries(raw, quantity);
  await savePlotInventory(plots);
  const [{ block, status, number: firstNumber }] = plots;
  state.selectedId = "";
  state.plotContext = { project: raw.project, block };
  // Sold plots have no list of their own; they are shown among the plot cards.
  const listed = plotViews.some(([view]) => view === status.toLowerCase());
  state.plotView = listed ? status.toLowerCase() : "pictorial";
  state.plotSearch = listed && quantity === 1 ? firstNumber : "";
  renderApp();
  showNotice(
    editing
      ? listed ? "Plot updated and moved to its status list." : "Plot updated. It is shown among the plot cards."
      : `${quantity} plot${quantity === 1 ? "" : "s"} added successfully and shown ${listed ? `in ${status.toLowerCase()} plots` : "among the plot cards"}.`,
  );
}

function refreshPlotBlockOptions(project) {
  const select = document.querySelector("[data-plot-block-control]");
  if (!select) return;
  replaceOptions(select, plotBlockOptions(project, ""));
}

// Changing a side works out the area again; the area can then be corrected by hand.
function updatePlotArea(form) {
  const { width, height, area } = form.elements;
  const total = areaOfSides(width.value, height.value);
  if (total) area.value = total;
  updatePlotFinancials(form);
}

function updatePlotFinancials(form, changed) {
  if (!form) return;
  // A corner plot always carries PLC, starting from the company's standard rate.
  const { corner, plc, plcPercent } = form.elements;
  if (changed?.name === "corner" && corner.value === "No") {
    plc.value = "No";
    plcPercent.value = "";
  } else if (["corner", "plc"].includes(changed?.name) && corner?.value === "Yes") {
    plc.value = "Yes";
    if (!Number(plcPercent.value)) plcPercent.value = cornerPlcPercent;
  }
  // A PLC percentage means PLC applies; choosing No clears the percentage.
  if (changed?.name === "plcPercent" && Number(changed.value) > 0) form.elements.plc.value = "Yes";
  if (changed?.name === "plc" && changed.value === "No") form.elements.plcPercent.value = "";
  const raw = Object.fromEntries(new FormData(form));
  const financial = plotFinancials(raw);
  const plcAmount = form.querySelector("[data-plot-plc-amount]");
  if (plcAmount) plcAmount.value = plcAmountText(financial);
  form.querySelectorAll("[data-plot-calculation]").forEach((field) => {
    field.value = displayMoney(financial[field.dataset.plotCalculation]);
  });
}

function refreshPartnerCommission(select) {
  const form = select?.closest("form");
  const option = select?.options[select.selectedIndex];
  const percent = form?.querySelector('[name="partnerPercent"]');
  if (percent && option) percent.value = option.dataset.partnerPercent || "0";
  updatePlotFinancials(form);
}

export {
  PlotManagement,
  savePlotProject,
  savePlotBlock,
  buildBatchPlots,
  savePlots,
  updatePlotArea,
  updatePlotFinancials,
  refreshPlotBlockOptions,
  refreshPartnerCommission,
};
