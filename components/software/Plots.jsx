import { PagedTable } from "./Paged.jsx";
import { EditSizeButton } from "./PlotSizeDialog.jsx";
import { NumberCard } from "./NumberCard.jsx";
import { isCornerPlot, plotSides } from "./PlotCards.jsx";
import { useState } from "react";
import { state } from "./state.js";
import {
  asText,
  staffList,
  staffText,
  staffAttributes,
  staffChild,
  StaffSelect,
} from "./viewProps.jsx";
import { partnerRecords, partnerData } from "./Partners.jsx";
import { esc } from "./session.js";

const plotPrefix = "PLOT_MANAGEMENT:";

const plotStatuses = [
  "Available",
  "Booked",
  "Sold",
  "Hold",
  "Cancelled",
];

const plotViews = [
  ["overview", "Overview"],
  ["pictorial", "Plot pictorial representation"],
  ["add-project", "Add project"],
  ["view-project", "View project"],
  ["add-block", "Add block"],
  ["view-block", "View block"],
  ["create-single", "Create single plot"],
  ["add-plot", "Add plot"],
  ["available", "Available plot"],
  ["booked", "Booked plot"],
  ["hold", "Hold plot"],
  ["cancelled", "Cancelled plot"],
];

function normalizePlotStatus(value) {
  const status = String(value || "Available").toLowerCase();
  if (status.includes("cancel")) return "Cancelled";
  if (status.includes("book")) return "Booked";
  if (status.includes("sold") || status.includes("register")) return "Sold";
  if (status.includes("hold")) return "Hold";
  if (status.includes("free")) return "Free";
  return "Available";
}

function plotData(record) {
  const fallback = {
    entity: "plot",
    project: record?.contact || "",
    block: record?.reference || "",
    number: record?.title || "",
    width: "",
    height: "",
    area: "",
    type: "PLOT",
    quantity: "1",
    rate: record?.amount || "",
    corner: "",
    plc: "No",
    plcPercent: "0",
    companyRate: "",
    partnerId: "",
    partnerPercent: "0",
    buyerName: "",
    buyerMobile: "",
    bookingAmount: "",
    bookingDate: "",
    paymentStatus: "Not applicable",
    basicValue: "",
    plcAmount: "",
    saleValue: "",
    companyValue: "",
    partnerCommission: "",
    netMargin: "",
    status: normalizePlotStatus(record?.status),
    notes: "",
  };
  if (!record) return fallback;
  if (String(record.notes || "").startsWith(plotPrefix)) {
    try {
      return {
        ...fallback,
        ...JSON.parse(record.notes.slice(plotPrefix.length)),
      };
    } catch (_) {}
  }
  return fallback;
}

function plotEntities(entity) {
  return state.records
    .filter((record) => record.module === "plot-management")
    .filter((record) => plotData(record).entity === entity);
}

function plotProjects() {
  return plotEntities("project");
}

function plotBlocks(project = "") {
  return plotEntities("block").filter(
    (record) => !project || plotData(record).project === project,
  );
}

function plotRecords() {
  return plotEntities("plot");
}

function plotArea(data) {
  const saved = Number(data.area);
  if (saved > 0) return saved;
  const width = Number(data.width),
    height = Number(data.height);
  return width > 0 && height > 0 ? width * height : 0;
}

// Shown when the mouse is over a plot in the plot map and in Registration.
function plotTip(data) {
  const area = plotArea(data);
  const size = [plotSides(data), area && `${area.toLocaleString("en-IN")} sq ft`].filter(Boolean).join(" · ");
  return `Plot ${data.number} · ${normalizePlotStatus(data.status)}\nSize: ${size || "not entered"}${isCornerPlot(data) ? "\nCorner plot" : ""}${plotFinancials(data).plcPercent ? `\nPLC ${plotFinancials(data).plcPercent}%` : ""}`;
}

function plotMoney(value) {
  const amount = Number(String(value || "").replace(/,/g, ""));
  return amount > 0 ? `₹${amount.toLocaleString("en-IN")}` : "Rate not set";
}

function plotNumber(value) {
  const parsed = Number(String(value || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function plotFinancials(data) {
  const area = plotArea(data);
  const rate = plotNumber(data.rate);
  const plcPercent =
    String(data.plc).toLowerCase() === "yes" ? plotNumber(data.plcPercent) : 0;
  const companyRate = plotNumber(data.companyRate);
  const partnerPercent =
    data.commissionSource === "sales" ? 0 : plotNumber(data.partnerPercent);
  const basicValue = area * rate;
  const plcAmount = (basicValue * plcPercent) / 100;
  const saleValue = basicValue + plcAmount;
  const companyValue = area * companyRate;
  const partnerCommission = (saleValue * partnerPercent) / 100;
  return {
    area,
    rate,
    plcPercent,
    companyRate,
    partnerPercent,
    basicValue,
    plcAmount,
    saleValue,
    companyValue,
    partnerCommission,
    netMargin: saleValue - companyValue - partnerCommission,
  };
}

function plcAmountText(financial) {
  return financial.plcPercent > 0 && !financial.basicValue
    ? "Enter plot size and rate first"
    : displayMoney(financial.plcAmount);
}

function displayMoney(value) {
  return `₹${Math.round(Number(value || 0)).toLocaleString("en-IN")}`;
}

function plotPartnerOptions(selected = "") {
  const options = staffList(
    partnerRecords().map((record) => {
      const partner = partnerData(record);
      const percent =
        partner.percent ||
        String(record.amount || "").replace(/[^\d.]/g, "") ||
        "0";
      return (
        <option
          value={asText(record.id)}
          data-partner-percent={asText(percent)}
          {...staffAttributes(record.id === selected ? "selected" : "")}
        >
          {asText(record.id)}
          {" · "}
          {asText(partner.name || record.title)}
          {" ("}
          {asText(percent)}%)
        </option>
      );
    }),
  );
  return (
    <>
      <option
        value=""
        data-partner-percent="0"
        {...staffAttributes(selected ? "" : "selected")}
      >
        {"No partner / direct sale"}
      </option>
      {staffChild(options)}
    </>
  );
}

function plotProjectOptions(selected = "") {
  const options = staffList(
    plotProjects().map((record) => {
      const data = plotData(record);
      return (
        <option
          value={asText(data.name || record.title)}
          {...staffAttributes(
            (data.name || record.title) === selected ? "selected" : "",
          )}
        >
          {asText(data.name || record.title)}
        </option>
      );
    }),
  );
  return (
    <>
      <option
        value=""
        {...staffAttributes(selected ? "" : "selected")}
        disabled
      >
        Select project
      </option>
      {staffChild(options)}
    </>
  );
}

function plotBlockOptions(project = "", selected = "", allowNoBlock = true) {
  if (!project)
    return (
      <option value="" data-staff-selected="" disabled>
        Select project first
      </option>
    );
  return (
    <>
      <option
        value=""
        {...staffAttributes(selected ? "" : "selected")}
        disabled={!allowNoBlock}
      >
        {allowNoBlock ? "No block" : "Select block"}
      </option>
      {staffChild(
        staffList(
          plotBlocks(project).map((record) => {
            const data = plotData(record);
            const name = data.name || record.title;
            return (
              <option
                value={asText(name)}
                {...staffAttributes(name === selected ? "selected" : "")}
              >
                {asText(name)}
              </option>
            );
          }),
        ),
      )}
    </>
  );
}

function plotField(label, name, value = "", options = {}) {
  const full = options.full ? " full" : "";
  const required = options.required ? " required" : "";
  const type = options.type || "text";
  const placeholder = options.placeholder
    ? ` placeholder="${esc(options.placeholder)}"`
    : "";
  const readonly = options.readonly ? " readonly" : "";
  const attrs = options.attrs || "";
  const id = `plot-${name}`;
  if (type === "textarea")
    return (
      <label className={"plot-field" + staffText(full)} htmlFor={staffText(id)}>
        <span>{asText(label)}</span>
        <textarea
          id={staffText(id)}
          name={asText(name)}
          {...staffAttributes(required)}
          {...staffAttributes(placeholder)}
          {...staffAttributes(readonly)}
          {...staffAttributes(attrs)}
          defaultValue={asText(value)}
        />
      </label>
    );
  return (
    <label className={"plot-field" + staffText(full)} htmlFor={staffText(id)}>
      <span>{asText(label)}</span>
      <input
        id={staffText(id)}
        name={asText(name)}
        type={asText(type)}
        defaultValue={asText(value)}
        {...staffAttributes(required)}
        {...staffAttributes(placeholder)}
        {...staffAttributes(readonly)}
        {...staffAttributes(attrs)}
      />
    </label>
  );
}

function plotSelect(label, name, options, selected = "", config = {}) {
  const full = config.full ? " full" : "";
  const required = config.required ? " required" : "";
  const attrs = config.attrs || "";
  return (
    <label
      className={"plot-field" + staffText(full)}
      htmlFor={"plot-" + staffText(name)}
    >
      <span>{asText(label)}</span>
      <StaffSelect
        id={"plot-" + staffText(name)}
        name={asText(name)}
        {...staffAttributes(required)}
        {...staffAttributes(attrs)}
      >
        {staffChild(options)}
      </StaffSelect>
    </label>
  );
}

function plotTabs() {
  return (
    <nav className="plot-tabs" aria-label="Plot management actions">
      {staffChild(
        staffList(
          plotViews.map(([view, label]) => (
            <button
              className={
                "plot-tab " +
                staffText(state.plotView === view ? "active" : "") +
                " " +
                staffText(
                  [
                    "available",
                    "booked",
                    "hold",
                    "cancelled",
                  ].includes(view)
                    ? "status-tab"
                    : "",
                )
              }
              data-action="plot-view"
              data-view={staffText(view)}
            >
              {asText(label)}
            </button>
          )),
        ),
      )}
    </nav>
  );
}

function plotStatusBadge(status) {
  const value = normalizePlotStatus(status);
  return (
    <span
      className={
        "status " +
        staffText(
          { Available: "available", Booked: "booked", Hold: "warn", Sold: "draft", Cancelled: "draft" }[value] || "",
        )
      }
    >
      {asText(value)}
    </span>
  );
}

function plotEntityItem(record, entity) {
  const data = plotData(record);
  if (entity === "project") {
    const project = data.name || record.title;
    const blocks = plotBlocks(project).length;
    const plots = plotRecords().filter(
      (item) => plotData(item).project === project,
    ).length;
    return (
      <article className="plot-item">
        <div>
          <div className="plot-item-title">{asText(project)}</div>
          <div className="plot-item-meta">
            {staffChild(blocks)}
            {" block"}
            {staffChild(blocks === 1 ? "" : "s")}
            {" · "}
            {staffChild(plots)}
            {" plot"}
            {staffChild(plots === 1 ? "" : "s")}
          </div>
        </div>
        <div className="plot-item-actions">
          <span className="status">Active</span>
          <button
            className="btn btn-soft btn-small"
            data-action="plot-edit"
            data-id={asText(record.id)}
            data-entity="project"
          >
            Edit
          </button>
        </div>
      </article>
    );
  }
  if (entity === "block") {
    const name = data.name || record.title;
    const count = plotRecords().filter((item) => {
      const plot = plotData(item);
      return plot.project === data.project && plot.block === name;
    }).length;
    return (
      <article className="plot-item">
        <div>
          <div className="plot-item-title">{asText(name)}</div>
          <div className="plot-item-meta">
            {asText(data.project || "Project not selected")}
            {" · "}
            {staffChild(count)}
            {" plot"}
            {staffChild(count === 1 ? "" : "s")}
            {" · "}
            {asText(data.description || "No block note")}
          </div>
        </div>
        <div className="plot-item-actions">
          <span className="status">Active</span>
          <button
            className="btn btn-soft btn-small"
            data-action="plot-edit"
            data-id={asText(record.id)}
            data-entity="block"
          >
            Edit
          </button>
        </div>
      </article>
    );
  }
  const area = plotArea(data);
  const financial = plotFinancials(data);
  return (
    <article className="plot-item">
      <div>
        <div className="plot-item-title">
          {"Plot "}
          {asText(data.number || record.title)}
        </div>
        <div className="plot-item-meta">
          {asText(data.project || "Project not selected")}
          {" · "}
          {asText(data.block || "Block not selected")}
          {" · "}
          {staffChild(area ? `${esc(area)} sq ft` : "Area not set")}
          {" · "}
          {staffChild(plotMoney(data.rate))}
          {" · sale "}
          {staffChild(displayMoney(financial.saleValue))}
          {" · margin "}
          {staffChild(displayMoney(financial.netMargin))}
        </div>
      </div>
      <div className="plot-item-actions">
        {staffChild(plotStatusBadge(data.status || record.status))}
        <button
          className="btn btn-soft btn-small"
          data-action="plot-edit"
          data-id={asText(record.id)}
          data-entity="plot"
        >
          Edit
        </button>
      </div>
    </article>
  );
}

function emptyPlotList(message, action = "add-project", label = "Add project") {
  const context =
    action === "add-block" && state.plotContext.project
      ? ` data-project="${esc(state.plotContext.project)}"`
      : action === "add-plot" && state.plotContext.project
        ? ` data-project="${esc(state.plotContext.project)}" data-block="${esc(state.plotContext.block)}"`
        : "";
  return (
    <div className="empty">
      {asText(message)}
      <br />
      <button
        className="btn btn-soft btn-small mt-[12px]!"
        data-action="plot-view"
        data-view={staffText(action)}
        {...staffAttributes(context)}
      >
        {asText(label)}
      </button>
    </div>
  );
}

function PlotOverview() {
  const projects = plotProjects(),
    blocks = plotEntities("block"),
    plots = plotRecords();
  const cards = [
    ["Add project", "Set up a project", "add-project"],
    ["Add block", "Create blocks under a selected project", "add-block"],
    ["Add 20 plots", "Create 20 consecutive plots at one time", "add-plot"],
    ["Plot pictorial", "See colour-coded plot availability", "pictorial"],
  ];
  const financials = plots.map((record) => plotFinancials(plotData(record)));
  const inventoryValue = financials.reduce(
    (total, value) => total + value.saleValue,
    0,
  );
  const expectedMargin = financials.reduce(
    (total, value) => total + value.netMargin,
    0,
  );
  return (
    <section className="plot-overview">
      <div className="plot-overview-copy">
        <div className="eyebrow">{"PROJECT, BLOCK & PLOT CONTROL"}</div>
        <h2>Build your plot inventory in order.</h2>
        <p>
          Create the project first, add its blocks, and then enter one or more
          plots. Every saved plot can be reviewed by availability, booking,
          hold, or cancelled status.
        </p>
        <div className="insight-grid">
          {[
            ["Projects", projects, "Configured projects"],
            ["Blocks", blocks, "Project blocks"],
            ["Plots", plots, "Inventory records"],
            ["Available", plots.filter((record) => normalizePlotStatus(plotData(record).status) === "Available"), "Open plots"],
          ].map(([label, records, note]) => (
            <NumberCard key={label} variant="insight" label={label} value={records.length} note={note} items={records} />
          ))}
        </div>
        <p className="hint m-0! mt-[16px]!">
          {"Inventory selling value: "}
          <strong>{staffChild(displayMoney(inventoryValue))}</strong>
          {" · Expected company margin: "}
          <strong>{staffChild(displayMoney(expectedMargin))}</strong>
        </p>
      </div>
      <div className="plot-action-grid">
        {staffChild(
          staffList(
            cards.map(([title, note, view]) => (
              <button
                className="plot-action"
                data-action="plot-view"
                data-view={staffText(view)}
              >
                <strong>{asText(title)}</strong>
                <span>{asText(note)}</span>
              </button>
            )),
          ),
        )}
      </div>
    </section>
  );
}

function ProjectForm() {
  const selected = state.records.find(
    (record) =>
      record.id === state.selectedId && plotData(record).entity === "project",
  );
  const data = selected ? plotData(selected) : { name: "", notes: "" };
  return (
    <section className="plot-form-layout">
      <form id="plotProjectForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="plot-form-head">
          <div>
            <h2>{staffChild(selected ? "Edit project" : "Add project")}</h2>
            <p>
              Enter the project details shown in your existing plot workflow.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              plotField("Project name", "name", data.name, {
                required: true,
                full: true,
                placeholder: "Enter project name",
              }),
            )}
            {!selected && plotField("No. of plots without a block", "quantity", "", {
              type: "number",
              placeholder: "Optional · e.g. 20",
              attrs: ' min="1" max="100" step="1"',
            })}
            {staffChild(
              plotField("Project notes", "notes", data.notes, {
                type: "textarea",
                full: true,
                placeholder: "Optional project note",
              }),
            )}
          </div>
        </div>
        <div className="plot-form-actions">
          {staffChild(
            selected ? (
              <button
                className="btn btn-danger"
                type="button"
                data-action="delete-plot-entity"
              >
                Delete project
              </button>
            ) : (
              ""
            ),
          )}
          <button
            className="btn btn-outline"
            type="button"
            data-action="plot-reset"
          >
            Reset
          </button>
          <button className="btn btn-gold" type="submit">
            {staffChild(selected ? "Update project" : "Submit project")}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Project details</h3>
        <p>
          Save the project name and any useful internal notes before setting up
          its blocks and plots.
        </p>
        <ul>
          <li>Project names must be unique.</li>
          <li>Enter a plot count to create plots numbered from 1 directly under the project.</li>
          <li>Set plot sizes and rates later in Edit plot.</li>
          <li>Use View project for its current block and plot totals.</li>
        </ul>
      </aside>
    </section>
  );
}

function BlockForm() {
  const [blockName, setBlockName] = useState("");
  const selected = state.records.find(
    (record) =>
      record.id === state.selectedId && plotData(record).entity === "block",
  );
  const data = selected
    ? plotData(selected)
    : { project: state.plotContext.project || "", name: "", description: "" };
  const hasProjects = plotProjects().length > 0;
  return (
    <section className="plot-form-layout">
      <form id="plotBlockForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="plot-form-head">
          <div>
            <h2>{staffChild(selected ? "Edit block" : "Add block")}</h2>
            <p>
              Assign every block to an existing project before plots are
              created.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              plotSelect(
                "Project name",
                "project",
                plotProjectOptions(data.project),
                data.project,
                { required: true, full: true },
              ),
            )}
            <label className="plot-field">
              <span>Block name</span>
              <input
                name="name"
                defaultValue={asText(data.name)}
                onChange={(event) => setBlockName(event.target.value)}
                placeholder="e.g. Block A"
                maxLength={140}
                required
              />
            </label>
            {!selected && blockName.trim() && <PlotBatchFields />}
            {staffChild(
              plotField("Block note", "description", data.description, {
                type: "textarea",
                full: true,
                placeholder: "Optional location or layout note",
              }),
            )}
          </div>
        </div>
        <div className="plot-form-actions">
          {staffChild(
            selected ? (
              <button
                className="btn btn-danger"
                type="button"
                data-action="delete-plot-entity"
              >
                Delete block
              </button>
            ) : (
              ""
            ),
          )}
          <button
            className="btn btn-outline"
            type="button"
            data-action="plot-reset"
          >
            Reset
          </button>
          <button
            className="btn btn-gold"
            type="submit"
            {...staffAttributes(hasProjects ? "" : "disabled")}
          >
            {staffChild(selected ? "Update block" : "Submit block")}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Block details</h3>
        <p>
          {staffChild(
            hasProjects
              ? "Select the project and enter the block name shown in its layout."
              : "Add a project before adding a block.",
          )}
        </p>
        <ul>
          <li>Each block name is unique within its project.</li>
          <li>Enter a plot count to add plots and their pricing when you save this block.</li>
          <li>Use View block to check the total inventory in each block.</li>
        </ul>
      </aside>
    </section>
  );
}

function PlotBatchFields() {
  const [count, setCount] = useState("");
  const [available, setAvailable] = useState(null); // null: all of them
  const quantity = Number(count);
  const showDetails = Number.isInteger(quantity) && quantity >= 1 && quantity <= 100;
  const others = available === null || available === "" ? 0 : Math.max(quantity - Number(available), 0);

  return (
    <fieldset className="plot-field full plot-batch-fields">
      <legend>Plots in this block</legend>
      <div className="plot-fields">
        <label className="plot-field">
          <span>No. of plots to create</span>
          <input
            name="quantity"
            type="number"
            min={0}
            max={100}
            step={1}
            value={count}
            onChange={(event) => setCount(event.target.value)}
            placeholder="Enter 0 if there are no plots yet"
            required
          />
        </label>
        {showDetails && (
          <>
            <label className="plot-field">
              <span>How many are available</span>
              <input
                name="availableCount"
                type="number"
                min={0}
                max={quantity}
                step={1}
                value={available ?? count}
                onChange={(event) => setAvailable(event.target.value)}
                required
              />
            </label>
            <label className="plot-field">
              <span>Not available</span>
              <input value={others} readOnly />
            </label>
            {plotField("First plot number", "number", "", {
              placeholder: "Automatic if left blank",
            })}
            {quantity > 1 && <p className="plot-field full hint">These details apply to all {quantity} new plots. You can edit each plot individually in Plot Management.</p>}
            {others > 0 && <p className="plot-field full hint">The first {quantity - others} plot numbers are saved as available and the last {others} with the status and buyer you enter below.</p>}
            <PlotDetailsFields
              data={{ ...plotData(), status: "Hold" }}
              statusName="plotStatus"
              statusLabel={others ? `Status of the ${others} not available` : ""}
              statuses={plotStatuses.filter((status) => status !== "Available")}
              notesName="plotNotes"
            />
          </>
        )}
      </div>
    </fieldset>
  );
}

function PlotDetailsFields({
  data,
  single = false,
  requiresSize = false,
  statusName = "status",
  statusLabel = "Plot status", // empty hides the status and buyer fields
  statuses = plotStatuses,
  notesName = "notes",
}) {
  // "Free" is no longer offered, but a plot saved with it keeps it until it is changed.
  const current = normalizePlotStatus(data.status);
  const statusOptions = staffList(
    [...statuses, ...(statuses.includes(current) || current === "Available" ? [] : [current])].map((status) => (
      <option
        value={staffText(status)}
        {...staffAttributes(
          normalizePlotStatus(data.status) === status ? "selected" : "",
        )}
      >
        {staffChild(status)}
      </option>
    )),
  );
  const typeOptions = staffList(
    ["PLOT", "SHOP", "VILLA", "COMMERCIAL"].map((type) => (
      <option {...staffAttributes(data.type === type ? "selected" : "")}>
        {staffChild(type)}
      </option>
    )),
  );
  const plcOptions = staffList(
    ["No", "Yes"].map((value) => (
      <option {...staffAttributes(data.plc === value ? "selected" : "")}>
        {staffChild(value)}
      </option>
    )),
  );
  const paymentOptions = staffList(
    [
      "Not applicable",
      "Booking advance received",
      "Part payment",
      "Fully paid",
      "Payment pending",
    ].map((value) => (
      <option
        {...staffAttributes(data.paymentStatus === value ? "selected" : "")}
      >
        {staffChild(value)}
      </option>
    )),
  );
  const financial = plotFinancials(data);
  return (
    <>
      <div className="plot-field">
        <span>Plot size</span>
        <div className="plot-size">
          <input
            name="width"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={asText(data.width || "")}
            aria-label="Plot width in ft"
            data-plot-size=""
            data-plot-finance-input=""
          />
          <span>×</span>
          <input
            name="height"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={asText(data.height || "")}
            aria-label="Plot height in ft"
            data-plot-size=""
            data-plot-finance-input=""
          />
        </div>
      </div>
      {staffChild(
        plotField("Plot area in sq ft", "area", plotArea(data) || "", {
          type: "number",
          required: requiresSize,
          placeholder: "Width × height, or type the area",
          attrs: ' min="0.01" step="any" data-plot-finance-input',
        }),
      )}
      {staffChild(plotSelect("Type", "type", typeOptions, data.type))}
      {plotField("Plot facing", "facing", data.facing, { placeholder: "e.g. East, park facing", attrs: ' maxlength="60"' })}
      {staffChild(
        plotSelect("Corner plot", "corner", staffList(["No", "Yes"].map((value) => (
          <option {...staffAttributes((isCornerPlot(data) ? "Yes" : "No") === value ? "selected" : "")}>{value}</option>
        ))), "", { attrs: " data-plot-finance-input" }),
      )}
      {staffChild(
        plotField("Rate (per sq ft)", "rate", data.rate, {
          type: "number",
          required: single || Boolean(data.rate),
          placeholder: "Selling rate",
          attrs: ' min="0" step="0.01" data-plot-finance-input',
        }),
      )}
      {staffChild(
        plotSelect("PLC applicable", "plc", plcOptions, data.plc, {
          attrs: " data-plot-finance-input",
        }),
      )}
      {staffChild(
        plotField("PLC percentage", "plcPercent", Number(data.plcPercent) ? data.plcPercent : "", {
          type: "number",
          placeholder: "e.g. 5",
          attrs: ' min="0" max="100" step="0.01" data-plot-finance-input',
        }),
      )}
      <label className="plot-field">
        <span>PLC amount (automatic)</span>
        <input readOnly data-plot-plc-amount="" defaultValue={plcAmountText(financial)} />
      </label>
      {staffChild(
        plotField(
          "Company rate (per sq ft)",
          "companyRate",
          data.companyRate,
          {
            type: "number",
            required: single || Boolean(data.companyRate),
            placeholder: "Company cost rate",
            attrs: ' min="0" step="0.01" data-plot-finance-input',
          },
        ),
      )}
      {staffChild(
        plotSelect(
          "Partner / channel partner",
          "partnerId",
          plotPartnerOptions(data.partnerId),
          data.partnerId,
          { full: true, attrs: " data-plot-partner-control" },
        ),
      )}
      {staffChild(
        plotField(
          "Partner commission percentage",
          "partnerPercent",
          data.partnerPercent,
          {
            type: "number",
            placeholder: "Commission %",
            attrs:
              ' min="0" max="100" step="0.01" data-plot-finance-input',
          },
        ),
      )}
      {statusLabel && (
        <>
          {staffChild(
            plotSelect(statusLabel, statusName, statusOptions, data.status),
          )}
          {staffChild(
            plotField("Buyer / customer name", "buyerName", data.buyerName, {
              placeholder: "Required when booked or sold",
            }),
          )}
          {staffChild(
            plotField("Buyer mobile", "buyerMobile", data.buyerMobile, {
              type: "tel",
              placeholder: "Enter buyer mobile",
            }),
          )}
          {staffChild(
            plotField("Booking amount", "bookingAmount", data.bookingAmount, {
              type: "number",
              placeholder: "Received amount",
              attrs: ' min="0" step="0.01"',
            }),
          )}
          {staffChild(
            plotField("Booking date", "bookingDate", data.bookingDate, {
              type: "date",
            }),
          )}
          {staffChild(
            plotSelect(
              "Payment status",
              "paymentStatus",
              paymentOptions,
              data.paymentStatus,
            ),
          )}
        </>
      )}
      <div className="plot-field full">
        <span>Automatic price and commission calculation</span>
        <div className="plot-finance-grid">
          {staffChild(
            plotField(
              "Basic plot value",
              "basicValue",
              displayMoney(financial.basicValue),
              {
                readonly: true,
                attrs: ' data-plot-calculation="basicValue"',
              },
            ),
          )}
          {staffChild(
            plotField(
              "PLC amount",
              "plcAmount",
              displayMoney(financial.plcAmount),
              {
                readonly: true,
                attrs: ' data-plot-calculation="plcAmount"',
              },
            ),
          )}
          {staffChild(
            plotField(
              "Selling value",
              "saleValue",
              displayMoney(financial.saleValue),
              {
                readonly: true,
                attrs: ' data-plot-calculation="saleValue"',
              },
            ),
          )}
          {staffChild(
            plotField(
              "Company cost",
              "companyValue",
              displayMoney(financial.companyValue),
              {
                readonly: true,
                attrs: ' data-plot-calculation="companyValue"',
              },
            ),
          )}
          {staffChild(
            plotField(
              "Partner commission",
              "partnerCommission",
              displayMoney(financial.partnerCommission),
              {
                readonly: true,
                attrs: ' data-plot-calculation="partnerCommission"',
              },
            ),
          )}
          {staffChild(
            plotField(
              "Net company margin",
              "netMargin",
              displayMoney(financial.netMargin),
              {
                readonly: true,
                attrs: ' data-plot-calculation="netMargin"',
              },
            ),
          )}
        </div>
      </div>
      {staffChild(
        plotField("Remark", notesName, data.notes, {
          type: "textarea",
          full: true,
          placeholder: "Optional plot note",
        }),
      )}
    </>
  );
}

function PlotForm({ single = false }) {
  const selected = state.records.find(
    (record) =>
      record.id === state.selectedId && plotData(record).entity === "plot",
  );
  const data = selected
    ? plotData(selected)
    : {
        project: state.plotContext.project || "",
        block: state.plotContext.block || "",
        number: "",
        width: single ? "1" : "",
        height: single ? "1" : "",
        type: "PLOT",
        quantity: "1",
        rate: "",
        plc: "No",
        plcPercent: "0",
        companyRate: "",
        partnerId: "",
        partnerPercent: "0",
        buyerName: "",
        buyerMobile: "",
        bookingAmount: "",
        bookingDate: "",
        paymentStatus: "Not applicable",
        status: "Available",
        notes: "",
      };
  const editing = Boolean(selected);
  const hasProjects = plotProjects().length > 0;
  const requiresSize = single || plotArea(data) > 0;
  const quantity = editing || single ? "1" : data.quantity || "1";
  return (
    <section className="plot-form-layout">
      <form id="plotForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <input
          type="hidden"
          name="single"
          defaultValue={staffText(single || editing ? "true" : "false")}
        />
        <div className="plot-form-head">
          <div>
            <h2>
              {staffChild(
                editing
                  ? "Edit plot"
                  : single
                    ? "Create single plot"
                    : "Add plot",
              )}
            </h2>
            <p>
              {staffChild(
                editing
                  ? "Update the plot, booking, price, commission, or status."
                  : single
                    ? "Create one priced plot directly under a project or inside a block."
                    : "Enter a plot count to create consecutive plots. Size and rates can be added later.",
              )}
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              plotSelect(
                "Select project",
                "project",
                plotProjectOptions(data.project),
                data.project,
                {
                  required: true,
                  full: true,
                  attrs: " data-plot-project-control",
                },
              ),
            )}
            {staffChild(
              plotSelect(
                "Block (optional)",
                "block",
                plotBlockOptions(data.project, data.block),
                data.block,
                { attrs: " data-plot-block-control" },
              ),
            )}
            {staffChild(
              plotField(editing || single ? "Plot number" : "First plot number", "number", data.number, {
                required: editing || single,
                placeholder: editing || single ? "e.g. A-101" : "Automatic if left blank",
              }),
            )}
            {staffChild(
              plotField("No. of plots to create", "quantity", quantity, {
                type: "number",
                required: true,
                attrs: ` min="1" max="100" step="1" ${single || editing ? "readonly" : ""}`,
              }),
            )}
            <PlotDetailsFields data={data} single={single} requiresSize={requiresSize} />
          </div>
        </div>
        <div className="plot-form-actions">
          {staffChild(
            editing ? (
              <button
                className="btn btn-danger"
                type="button"
                data-action="delete-plot-entity"
              >
                Delete plot
              </button>
            ) : (
              ""
            ),
          )}
          <button
            className="btn btn-outline"
            type="button"
            data-action="plot-reset"
          >
            Reset
          </button>
          <button
            className="btn btn-gold"
            type="submit"
            {...staffAttributes(hasProjects ? "" : "disabled")}
          >
            {staffChild(
              editing ? "Update plot" : single ? "Create plot" : "Submit plot",
            )}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Plot pricing</h3>
        <p>
          {staffChild(
            hasProjects
              ? "Area, selling value, PLC, company cost, partner commission, and net company margin recalculate automatically while you fill the form."
              : "Create a project before adding plots.",
          )}
        </p>
        <ul>
          <li>Rate and company rate are saved per sq ft.</li>
          <li>
            {
              "PLC and partner commission are percentages of the basic/selling price."
            }
          </li>
          <li>
            Buyer and payment details remain with every booked or sold plot.
          </li>
        </ul>
      </aside>
    </section>
  );
}

function plotSearchControls(label, addView, addLabel) {
  const context =
    addView === "add-block" && state.plotContext.project
      ? ` data-project="${esc(state.plotContext.project)}"`
      : addView === "add-plot" && state.plotContext.project
        ? ` data-project="${esc(state.plotContext.project)}" data-block="${esc(state.plotContext.block)}"`
        : "";
  return (
    <section className="plot-filter">
      <label htmlFor="plot-list-search">
        <span>{asText(label)}</span>
        <input
          id="plot-list-search"
          data-plot-list-search=""
          defaultValue={asText(state.plotSearch)}
          placeholder={"Enter " + asText(label.toLowerCase())}
        />
      </label>
      <div className="plot-filter-actions">
        <button className="btn btn-soft" data-action="plot-list-search">
          Search
        </button>
        <button className="btn btn-gold" data-action="plot-list-reset">
          Reset
        </button>
        <button
          className="btn btn-outline"
          data-action="plot-view"
          data-view={staffText(addView)}
          {...staffAttributes(context)}
        >
          {staffChild(addLabel)}
        </button>
      </div>
    </section>
  );
}

function plotMatchesSearch(record, kind) {
  const query = String(state.plotSearch || "")
    .trim()
    .toLowerCase();
  if (!query) return true;
  const data = plotData(record);
  const values =
    kind === "project"
      ? [data.name, data.notes]
      : kind === "block"
        ? [data.project, data.name, data.description]
        : [
            data.project,
            data.block,
            data.number,
            data.type,
            data.status,
            data.rate,
          ];
  return values.join(" ").toLowerCase().includes(query);
}

function PlotTable({ kind, records }) {
  const rows = staffList(
    records.map((record, index) => {
      const data = plotData(record);
      if (kind === "project") {
        const project = data.name || record.title;
        return (
          <tr>
            <td className="muted">{staffChild(index + 1)}</td>
            <td>
              <strong>{asText(project)}</strong>
            </td>
            <td className="table-actions">
              <button
                className="btn btn-outline btn-small"
                data-action="plot-view"
                data-view="view-block"
                data-project={asText(project)}
                data-search={asText(project)}
              >
                Blocks
              </button>
              <button
                className="btn btn-gold btn-small"
                data-action="plot-view"
                data-view="add-plot"
                data-project={asText(project)}
              >
                Add plots
              </button>
              <button
                className="btn btn-soft btn-small"
                data-action="plot-view"
                data-view="add-block"
                data-project={asText(project)}
              >
                Add block
              </button>
              <button
                className="btn btn-soft btn-small"
                data-action="plot-edit"
                data-id={asText(record.id)}
                data-entity="project"
              >
                Edit
              </button>
            </td>
          </tr>
        );
      }
      if (kind === "block")
        return (
          <tr>
            <td className="muted">{staffChild(index + 1)}</td>
            <td>{asText(data.project || "—")}</td>
            <td>
              <strong>{asText(data.name || record.title)}</strong>
            </td>
            <td className="table-actions">
              <button
                className="btn btn-gold btn-small"
                data-action="plot-view"
                data-view="add-plot"
                data-project={asText(data.project || "")}
                data-block={asText(data.name || record.title)}
              >
                Add plot
              </button>
              <button
                className="btn btn-soft btn-small"
                data-action="plot-edit"
                data-id={asText(record.id)}
                data-entity="block"
              >
                Edit
              </button>
            </td>
          </tr>
        );
      const area = plotArea(data);
      const financial = plotFinancials(data);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>{asText(data.project || "—")}</td>
          <td>{asText(data.block || "—")}</td>
          <td>
            <strong>{asText(data.number || record.title)}</strong>
          </td>
          <td>
            {staffChild(area ? `${esc(area)} sq ft` : "—")}
            {plotSides(data) && <small className="cell-sub">{plotSides(data)}</small>}
            {isCornerPlot(data) && <small className="cell-sub">Corner plot</small>}
            <EditSizeButton id={record.id} />
          </td>
          <td>{staffChild(plotMoney(data.rate))}</td>
          <td>
            {staffChild(displayMoney(financial.saleValue))}
            {financial.plcAmount > 0 && <small className="cell-sub">{`incl. PLC ${financial.plcPercent}% ${displayMoney(financial.plcAmount)}`}</small>}
          </td>
          <td>{staffChild(plotStatusBadge(data.status))}</td>
          <td className="table-actions">
            <button
              className="btn btn-soft btn-small"
              data-action="plot-edit"
              data-id={asText(record.id)}
              data-entity="plot"
            >
              Edit
            </button>
          </td>
        </tr>
      );
    }),
  );
  const heads =
    kind === "project" ? (
      <tr>
        <th>S. No.</th>
        <th>Project</th>
        <th className="table-actions">Actions</th>
      </tr>
    ) : kind === "block" ? (
      <tr>
        <th>S. No.</th>
        <th>Project</th>
        <th>Block</th>
        <th className="table-actions">Actions</th>
      </tr>
    ) : (
      <tr>
        <th>S. No.</th>
        <th>Project</th>
        <th>Block</th>
        <th>Plot</th>
        <th>Area</th>
        <th>Rate</th>
        <th>Selling value</th>
        <th>Status</th>
        <th className="table-actions">Edit</th>
      </tr>
    );
  return (
    <div className="plot-table-wrap">
      <PagedTable className="plot-table">
        <thead>{staffChild(heads)}</thead>
        <tbody>{staffChild(rows)}</tbody>
      </PagedTable>
    </div>
  );
}

function PlotList({ kind }) {
  const allRecords =
    kind === "project"
      ? plotProjects()
      : kind === "block"
        ? plotEntities("block")
        : plotRecords().sort((a, b) =>
            String(plotData(a).number).localeCompare(
              String(plotData(b).number),
              undefined,
              { numeric: true },
            ),
          );
  const records = allRecords.filter((record) =>
    plotMatchesSearch(record, kind),
  );
  const heading =
    kind === "project"
      ? "View project"
      : kind === "block"
        ? "View block"
        : "View plots";
  const searchLabel =
    kind === "project"
      ? "Enter project name"
      : kind === "block"
        ? "Enter block name"
        : "Enter plot number";
  const emptyAction =
    kind === "project"
      ? "add-project"
      : kind === "block"
        ? "add-block"
        : "add-plot";
  const emptyLabel =
    kind === "project" ? "Add New" : kind === "block" ? "Add New" : "Add plot";
  const emptyMessage = state.plotSearch
    ? `No ${kind}s match your search.`
    : `No ${kind}s have been saved yet.`;
  return (
    <section>
      <div className="page-head mb-[16px]!">
        <div>
          <h2>{staffChild(heading)}</h2>
          <p className="hint">
            {staffChild(records.length)}
            {" record"}
            {staffChild(records.length === 1 ? "" : "s")}
            {" shown"}
          </p>
        </div>
      </div>
      {staffChild(plotSearchControls(searchLabel, emptyAction, emptyLabel))}
      {staffChild(
        records.length ? (
          <PlotTable kind={kind} records={records} />
        ) : (
          emptyPlotList(emptyMessage, emptyAction, emptyLabel)
        ),
      )}
    </section>
  );
}

function PlotStatusList({ status }) {
  const label = normalizePlotStatus(status);
  const allRecords = plotRecords().filter(
    (record) => normalizePlotStatus(plotData(record).status) === label,
  );
  const records = allRecords.filter((record) =>
    plotMatchesSearch(record, "plot"),
  );
  const emptyMessage = state.plotSearch
    ? `No ${label.toLowerCase()} plots match your search.`
    : `No plots are currently marked ${label.toLowerCase()}.`;
  return (
    <section>
      <div className="page-head mb-[16px]!">
        <div>
          <h2>
            {staffChild(label)}
            {" plots"}
          </h2>
          <p className="hint">
            {staffChild(records.length)}
            {" plot"}
            {staffChild(records.length === 1 ? "" : "s")}
            {" currently marked "}
            {staffChild(label.toLowerCase())}.
          </p>
        </div>
      </div>
      {staffChild(
        plotSearchControls("Enter plot number", "add-plot", "Add plot"),
      )}
      {staffChild(
        records.length ? (
          <PlotTable kind="plot" records={records} />
        ) : (
          emptyPlotList(emptyMessage, "add-plot", "Add plot")
        ),
      )}
    </section>
  );
}

export {
  plotRecords,
  normalizePlotStatus,
  plotTip,
  plcAmountText,
  plotData,
  plotStatusBadge,
  plotProjects,
  plotBlocks,
  plotFinancials,
  plotArea,
  displayMoney,
  emptyPlotList,
  plotViews,
  PlotOverview,
  ProjectForm,
  PlotList,
  BlockForm,
  PlotBatchFields,
  PlotForm,
  PlotStatusList,
  plotTabs,
  plotPrefix,
  plotEntities,
  plotBlockOptions,
};
