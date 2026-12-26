import {
  plotProjects,
  plotData,
  plotRecords,
  plotBlocks,
  normalizePlotStatus,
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
import { StaffLayout } from "./Layout.jsx";
import { renderApp } from "./screens.jsx";

function Pictorial() {
  const projects = plotProjects();
  const projectNames = projects.map(
    (record) => plotData(record).name || record.title,
  );
  const orphanProjects = [
    ...new Set(
      plotRecords()
        .map((record) => plotData(record).project)
        .filter((name) => name && !projectNames.includes(name)),
    ),
  ];
  const names = [...projectNames, ...orphanProjects];
  const maps = staffList(
    names.map((project) => {
      const projectPlots = plotRecords().filter((record) => plotData(record).project === project);
      const savedBlocks = plotBlocks(project).map(
        (record) => plotData(record).name || record.title,
      );
      const plotBlockNames = projectPlots.map((record) => plotData(record).block || "");
      const blocks = [...new Set([...savedBlocks, ...plotBlockNames])];
      if (!blocks.length) blocks.push("");
      return (
        <article className="plot-map-project">
          <div className="plot-map-project-head">
            <div>
              <h2>{asText(project)}</h2>
              <div className="hint">
                {staffChild(projectPlots.length)}
                {" plot"}
                {projectPlots.length === 1 ? "" : "s"}
                {" in inventory"}
              </div>
            </div>
            <button
              className="btn btn-soft btn-small"
              data-action="plot-view"
              data-view="add-block"
              data-project={asText(project)}
            >
              Add block
            </button>
          </div>
          <div className="plot-map-blocks">
            {staffList(
              blocks.map((block) => {
                const plots = projectPlots
                  .filter((record) => (plotData(record).block || "") === block)
                  .sort((a, b) =>
                    String(plotData(a).number).localeCompare(
                      String(plotData(b).number),
                      undefined,
                      { numeric: true },
                    ),
                  );
                return (
                  <section className="plot-map-block">
                    <strong>{asText(block || "Plots without a block")}</strong>
                    <button
                      className="btn btn-gold btn-small mb-[10px]!"
                      data-action="plot-view"
                      data-view="add-plot"
                      data-project={asText(project)}
                      data-block={asText(block)}
                    >
                      Add plot
                    </button>
                    <div className="plot-cells">
                      {staffChild(
                        plots.length ? (
                          staffList(
                            plots.map((record) => {
                              const data = plotData(record);
                              const status = normalizePlotStatus(
                                data.status,
                              ).toLowerCase();
                              return (
                                <button
                                  className={
                                    "plot-cell " + staffText(status)
                                  }
                                  data-plot-tip={plotTip(data)}
                                  aria-label={plotTip(data)}
                                  data-action="plot-edit"
                                  data-id={asText(record.id)}
                                  data-entity="plot"
                                >
                                  {asText(data.number)}
                                </button>
                              );
                            }),
                          )
                        ) : (
                          <span className="plot-empty-block">
                            No plots added
                          </span>
                        ),
                      )}
                    </div>
                  </section>
                );
              }),
            )}
          </div>
        </article>
      );
    }),
  );
  return (
    <section className="plot-map">
      {staffChild(
        maps ||
          emptyPlotList(
            "Add a project to start the pictorial plot view.",
            "add-project",
            "Add project",
          ),
      )}
      <div className="plot-legend">
        <span>
          <i className="available" />
          Available
        </span>
        <span>
          <i className="booked" />
          Booked
        </span>
        <span>
          <i className="sold" />
          Sold
        </span>
        <span>
          <i className="hold" />
          Hold
        </span>
        <span>
          <i className="free" />
          Free
        </span>
        <span>
          <i className="cancelled" />
          Cancelled
        </span>
      </div>
    </section>
  );
}

function PlotManagement() {
  if (!plotViews.some(([view]) => view === state.plotView))
    state.plotView = "overview";
  let content = "";
  if (state.plotView === "overview") content = <PlotOverview />;
  if (state.plotView === "pictorial") content = <Pictorial />;
  if (state.plotView === "add-project") content = <ProjectForm />;
  if (state.plotView === "view-project") content = <PlotList kind="project" />;
  if (state.plotView === "add-block") content = <BlockForm />;
  if (state.plotView === "view-block") content = <PlotList kind="block" />;
  if (state.plotView === "create-single") content = <PlotForm single={true} />;
  if (state.plotView === "add-plot") content = <PlotForm single={false} />;
  if (
    ["available", "booked", "sold", "hold", "free", "cancelled"].includes(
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
  const width = Number(raw.width),
    height = Number(raw.height),
    area = width * height;
  if ((raw.width || raw.height) && !(width > 0 && height > 0 && Number.isFinite(area)))
    throw new Error("Enter both a valid plot width and height.");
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
    area: area ? String(area) : "",
    commissionSource: previous.commissionSource,
  });
  return numbers.map((number) => ({
    id: raw.id,
    entity: "plot",
    project: raw.project,
    block,
    number,
    width: raw.width,
    height: raw.height,
    area: area ? String(area) : "",
    type: raw.type,
    facing: String(raw.facing || "").trim(),
    quantity: "1",
    rate: raw.rate,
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
  state.plotView = status.toLowerCase();
  state.plotSearch = quantity === 1 ? firstNumber : "";
  renderApp();
  showNotice(
    editing
      ? "Plot updated and moved to its status list."
      : `${quantity} plot${quantity === 1 ? "" : "s"} added successfully and shown in ${status.toLowerCase()} plots.`,
  );
}

function refreshPlotBlockOptions(project) {
  const select = document.querySelector("[data-plot-block-control]");
  if (!select) return;
  replaceOptions(select, plotBlockOptions(project, ""));
}

function updatePlotArea(form) {
  updatePlotFinancials(form);
}

function updatePlotFinancials(form, changed) {
  if (!form) return;
  // A PLC percentage means PLC applies; choosing No clears the percentage.
  if (changed?.name === "plcPercent" && Number(changed.value) > 0) form.elements.plc.value = "Yes";
  if (changed?.name === "plc" && changed.value === "No") form.elements.plcPercent.value = "";
  const raw = Object.fromEntries(new FormData(form));
  const financial = plotFinancials({ ...raw, area: "" });
  const area = form.querySelector("[data-plot-area]");
  if (area) area.value = financial.area > 0 ? financial.area : "";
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
