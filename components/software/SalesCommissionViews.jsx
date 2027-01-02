import { EditSizeButton } from "./PlotSizeDialog.jsx";
import { updateEvent } from "./liveSignals.js";
import { openPartnerAccount } from "./navigation.js";
import { NumberCard } from "./NumberCard.jsx";
import {
  asText,
  staffAttributes,
  staffChild,
  staffList,
  staffStyle,
  staffText,
  StaffSelect,
} from "./viewProps.jsx";
import {
  money,
  percent,
  dateISO,
  filterSales,
  summarize,
  rollup,
  makeReport,
  reportTypes,
} from "../../features/sales-commission/reports.js";

import {
  exportSalesExcel,
  exportSalesPdf,
  printSalesReport,
} from "../../features/sales-commission/exports.js";

import AssociatePlotGraphs from "./AssociatePlotGraphs.jsx";
import { cellValue, showDate, showDateTime, ShortId } from "./cellValue.jsx";
import { OpenPartnerButton } from "./OpenPartnerButton.jsx";
import portalConfig from "../../features/sales-commission/partner-portal.json";

export const salesSections = {
  overview: "Overview",
  agents: "Partners & Co Partners",
  tasks: "Partner Tasks",
  create: "Create Partner Account",
  tracking: "Plot Sales Tracking",
  commissions: "Commission Management",
  payments: "Commission Payments",
  accounts: "Partner Account Management",
  reports: "Sales & Commission Reports",
  settings: "Commission Settings",
  ...portalConfig.sections,
  "portal-control": "Partner Portal Controls",
};

export const salesModulePrefix = "sales-commission-";

const methods = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Cheque",
  "NEFT / RTGS",
  "Other",
];

const statuses = [
  "Pending Approval",
  "Approved",
  "On Hold",
  "Rejected",
  "Partially Paid",
  "Fully Paid",
  "Cancelled",
];

const policies = [
  ["booking", "After booking"],
  ["sale", "After confirmed sale"],
  ["full-payment", "After full customer payment"],
  ["proportional", "Proportional to receipts"],
];

const pageSize = 12;

const idForRequest = () =>
  [...crypto.getRandomValues(new Uint8Array(16))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>'"]/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        char
      ],
  );

const control = (label, action, id = "", kind = "outline") => (
  <button
    type="button"
    className={"btn btn-" + staffText(kind) + " btn-small"}
    data-sales-action={staffText(action)}
    data-id={asText(id)}
  >
    {asText(label)}
  </button>
);
const registrationButton = (bookingId) => (
  <button
    type="button"
    className="btn btn-outline btn-small"
    data-action="edit-registration"
    data-id={bookingId}
  >
    Open registration
  </button>
);

const badge = (value) => (
  <span
    className={
      "status " +
      staffText(
        ["Pending Approval", "On Hold", "Partially Paid"].includes(value)
          ? "warn"
          : ["Cancelled", "Rejected", "Inactive"].includes(value)
            ? "draft"
            : "",
      )
    }
  >
    {asText(value)}
  </span>
);

const panel = (title, body, extra = "") => (
  <section className="panel sales-panel">
    <div className="panel-head">
      <h2>{asText(title)}</h2>
      {staffChild(extra)}
    </div>
    <div className="panel-body">{staffChild(body)}</div>
  </section>
);

const field = (label, name, value = "", type = "text", attrs = "") => (
  <label className="plot-field">
    <span>{asText(label)}</span>
    <input
      name={asText(name)}
      type={staffText(type)}
      defaultValue={asText(value)}
      {...staffAttributes(attrs)}
    />
  </label>
);

const notes = (label, name, value = "", attrs = "") => (
  <label className="plot-field full">
    <span>{asText(label)}</span>
    <textarea
      name={asText(name)}
      {...staffAttributes(attrs)}
      defaultValue={asText(value)}
    />
  </label>
);

const select = (label, name, options, value = "", attrs = "") => (
  <label className="plot-field">
    <span>{asText(label)}</span>
    <StaffSelect name={asText(name)} {...staffAttributes(attrs)}>
      {" "}
      {staffChild(
        staffList(
          options.map((option) => {
            const [id, text] = Array.isArray(option)
              ? option
              : [option, option];
            return (
              <option
                value={asText(id)}
                {...staffAttributes(
                  String(id) === String(value) ? "selected" : "",
                )}
              >
                {asText(text)}
              </option>
            );
          }),
        ),
      )}
    </StaffSelect>
  </label>
);

const submit = (text) => (
  <button className="btn btn-gold" type="submit">
    {asText(text)}
  </button>
);

const form = (action, fields, label, id = "") => (
  <form data-sales-form={staffText(action)} data-id={asText(id)}>
    <div className="plot-fields">{staffChild(fields)}</div>
    <div className="action-row sales-form-actions">
      {staffChild(submit(label))}
    </div>
  </form>
);

const value = (amount, divisor = 100) =>
  amount == null ? "" : String(amount / divisor);

const dateDisplay = (value) => showDate(value) || "—";

const dateTime = (value) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      }).format(new Date(value))
    : "—";

const agentOptions = (agents, empty = "Select partner") => [
  ["", empty],
  ...agents.map((agent) => [agent.id, agent.name + " (" + agent.id + ")"]),
];

const cell = (display, sort = "") => ({ display, sort });

const actionColumn = (column) => column === "Actions";

// The change history stores raw values; show them the way staff read them.
const amountKeys = /^(amount|budget|bookingAmount|discount|incentive|perSqft|price|refund)$/;
const rateKeys = /^(rate|defaultRate|override)$/;
const hiddenKeys = /(^id|Id|Key|At|^at|^by|^section|^requestId|^file.*|^history|^source)$/;
function changeSummary(changes) {
  if (!changes) return "—";
  const words = (key) => {
    const text = key.replace(/([A-Z])/g, " $1").toLowerCase();
    return text[0].toUpperCase() + text.slice(1);
  };
  const show = (key, value) => {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "number" && amountKeys.test(key)) return money(value);
    if (typeof value === "number" && rateKeys.test(key)) return percent(value);
    if (key === "policy") return policies.find(([id]) => id === value)?.[1] || value;
    if (Array.isArray(value)) return value.length > 3 ? value.length + " selected" : value.join(", ");
    if (typeof value === "object")
      return Object.entries(value).map(([name, rate]) => name + " " + (typeof rate === "number" ? percent(rate) : rate)).join(", ");
    return cellValue(String(value));
  };
  const lines = Object.entries(changes).filter(
    ([key, value]) =>
      !hiddenKeys.test(key) &&
      value != null &&
      value !== "" &&
      !(typeof value === "object" && !Object.keys(value).length),
  );
  if (!lines.length) return "—";
  return (
    <dl className="cell-changes">
      {lines.map(([key, value]) => (
        <div key={key}>
          <dt>{words(key)}</dt>
          <dd>{key === "approval" ? "Approved" : show(key, value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function tables(state) {
  return (key, title, columns, original) => {
    const table = (state.tables[key] ||= {
      page: 0,
      query: "",
      sort: -1,
      reverse: false,
    });
    const sortValue = (row, index) => row[index]?.sort ?? row[index] ?? "";
    const query = table.query.toLowerCase().trim();
    const rows = original.filter(
      (row) =>
        !query ||
        row.some((value) =>
          String(value?.sort ?? value ?? "")
            .toLowerCase()
            .includes(query),
        ),
    );
    if (table.sort >= 0)
      rows.sort((a, b) => {
        const first = sortValue(a, table.sort),
          second = sortValue(b, table.sort);
        return (
          (typeof first === "number" && typeof second === "number"
            ? first - second
            : String(first).localeCompare(String(second), "en", {
                numeric: true,
              })) * (table.reverse ? -1 : 1)
        );
      });
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    table.page = Math.min(table.page, pages - 1);
    const toolbar = (
      <form
        className="action-row"
        data-sales-form="table-search"
        data-id={staffText(key)}
      >
        <input
          className="search"
          type="search"
          name="query"
          defaultValue={asText(table.query)}
          aria-label={"Search " + asText(title)}
          placeholder="Search records"
        />
        {staffChild(submit("Search"))}
      </form>
    );
    const headers = staffList(
      columns.map((column, index) => (
        <th
          scope="col"
          className={actionColumn(column) ? "cell-actions" : undefined}
          {...staffAttributes(
            table.sort === index
              ? `aria-sort="${table.reverse ? "descending" : "ascending"}"`
              : "",
          )}
        >
          <button
            type="button"
            className="sales-sort"
            data-sales-action="sort"
            data-id={staffText(key)}
            data-index={staffText(index)}
          >
            {asText(column)}
          </button>
        </th>
      )),
    );
    const body = staffList(
      rows
        .slice(table.page * pageSize, (table.page + 1) * pageSize)
        .map((row) => (
          <tr>
            {staffChild(
              staffList(
                row.map((value, index) =>
                  actionColumn(columns[index]) ? (
                    <td className="cell-actions" data-label={columns[index]}>
                      <div>{staffChild(value?.display ?? "")}</div>
                    </td>
                  ) : (
                    <td data-label={columns[index]}>{value?.display != null ? staffChild(value.display) : (cellValue(asText(value)) || "—")}</td>
                  ),
                ),
              ),
            )}
          </tr>
        )),
    );
    return panel(
      title,
      staffList([
        toolbar,
        <>
          <div className="plot-table-wrap">
            <table className="plot-table stack-table">
              <thead>
                <tr>{staffChild(headers)}</tr>
              </thead>
              <tbody>
                {staffChild(
                  body || (
                    <tr>
                      <td colSpan={staffText(columns.length)} className="empty">
                        No matching records.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <div className="sales-pagination">
            <span>
              {staffChild(rows.length)}
              {rows.length === 1 ? " record" : " records"}
              {" · Page "}
              {staffChild(table.page + 1)}
              {" of "}
              {staffChild(pages)}
            </span>
            <div className="action-row">
              <button
                type="button"
                className="btn btn-outline btn-small"
                data-sales-action="page-prev"
                data-id={staffText(key)}
                {...staffAttributes(table.page === 0 ? "disabled" : "")}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline btn-small"
                data-sales-action="page-next"
                data-id={staffText(key)}
                {...staffAttributes(table.page + 1 === pages ? "disabled" : "")}
              >
                Next
              </button>
            </div>
          </div>
        </>,
      ]),
    );
  };
}

const monetaryCell = (cents) => cell(esc(money(cents)), cents);

const percentageCell = (rate) => cell(esc(percent(rate)), rate ?? -1);

const topAgent = (sales) =>
  rollup(sales, (sale) => sale.agentName + " (" + sale.agentId + ")")
    .filter((agent) => agent.sold)
    .sort((a, b) => b.revenue - a.revenue || b.sold - a.sold)[0];

function cards(entries) {
  return (
    <div className="insight-grid sales-metrics">
      {entries.map(([label, value, items]) => (
        <NumberCard key={label} variant="insight" label={label} value={value} items={items} />
      ))}
    </div>
  );
}

// The sales behind a figure, each with its own part of it.
const saleItems = (sales, field) =>
  sales.map((sale) => ({
    key: sale.id || sale.key,
    title: [sale.project, sale.block && `Block ${sale.block}`, sale.plotNumber && `Plot ${sale.plotNumber}`].filter(Boolean).join(" / "),
    info: [sale.agentName || "No partner assigned", sale.customer],
    value: field ? money(sale[field]) : "",
    status: sale.status,
    date: showDate(sale.soldDate || sale.bookedDate),
  }));

// Picks the same sales that summarize() adds up.
export function salesBehind(sales) {
  const live = sales.filter((sale) => sale.status !== "Cancelled");
  const sold = live.filter((sale) => sale.saleStatus === "Sold");
  const having = (list, field) => saleItems(list.filter((sale) => sale[field]), field);
  return {
    totalBooked: saleItems(live.filter((sale) => sale.bookedDate || sale.saleStatus === "Booked")),
    sold: saleItems(sold),
    cancelled: saleItems(sales.filter((sale) => sale.status === "Cancelled")),
    revenue: having(sold, "net"),
    received: having(live, "received"),
    generated: having(live.filter((sale) => sale.status !== "Rejected"), "earned"),
    paid: having(sales, "paid"),
    pending: having(sales, "pending"),
    recovery: having(sales, "recovery"),
  };
}

function performance(totals, sales) {
  const list = salesBehind(sales);
  return cards([
    ["Total plots booked", totals.totalBooked, list.totalBooked],
    ["Plots sold", totals.sold, list.sold],
    ["Cancelled bookings", totals.cancelled, list.cancelled],
    ["Sales revenue", money(totals.revenue), list.revenue],
    ["Payments received", money(totals.received), list.received],
    ["Commission earned", money(totals.generated), list.generated],
    ["Commission paid", money(totals.paid), list.paid],
    ["Pending commission", money(totals.pending), list.pending],
    ["Recoverable commission", money(totals.recovery), list.recovery],
  ]);
}

function partnerAccountTotals(sales, payments) {
  const active = sales.filter((sale) => sale.status !== "Cancelled");
  const sum = (rows, field) => rows.reduce((total, row) => total + (Number(row[field]) || 0), 0);
  const customerTotal = sum(active, "net") + sum(active, "developmentCharges");
  const received = sum(active, "received");
  return {
    ...summarize(sales),
    plots: active.length,
    area: sum(active, "area"),
    customerTotal,
    received,
    balance: sum(active, "outstanding"),
    collectedPercent: customerTotal ? (received / customerTotal).toLocaleString("en-IN", { style: "percent", maximumFractionDigits: 2 }) : "—",
    paid: sum(payments, "amount"),
    payable: sum(sales, "payable"),
  };
}

const accountFigures = (figures) => (
  <dl className="sales-account-figures">
    {figures.map(([label, amount]) => (
      <div key={label}><dt>{label}</dt><dd>{amount}</dd></div>
    ))}
  </dl>
);

function chart(sales, active) {
  const monthly = rollup(sales, (row) =>
    (row.soldDate || row.bookedDate).slice(0, 7),
  )
    .filter((item) => /^\d{4}-\d{2}$/.test(item.label))
    .sort((a, b) => a.label.localeCompare(b.label));
  const max = Math.max(1, ...monthly.map((item) => item.revenue));
  const selected =
    monthly.find((item) => item.label === active) || monthly.at(-1);
  return panel(
    "Monthly performance",
    monthly.length ? (
      <>
        <div className="sales-chart" aria-label="Monthly sales revenue">
          {" "}
          {staffChild(
            staffList(
              monthly.map((item) => (
                <button
                  type="button"
                  data-sales-action="month"
                  data-id={staffText(item.label)}
                  aria-pressed={staffText(item === selected)}
                  aria-label={
                    staffText(item.label) + ": " + asText(money(item.revenue))
                  }
                >
                  <span
                    className="sales-bar"
                    style={staffStyle(
                      "--sales-height:" +
                        staffText((item.revenue / max) * 110) +
                        "px",
                    )}
                  />
                  <small>{staffChild(item.label)}</small>
                </button>
              )),
            ),
          )}{" "}
        </div>
        <p className="hint">
          {staffChild(selected.label)}
          {" · "}
          {staffChild(selected.sold)}
          {" sold · "}
          {asText(money(selected.revenue))}
          {" sales · "}
          {asText(money(selected.paid))}
          {" commission paid"}
        </p>
      </>
    ) : (
      <div className="empty">
        Monthly performance appears after a sale is assigned.
      </div>
    ),
  );
}

function filterForm(filters, agents, report = "") {
  const periods = [
    ["", "All dates"],
    ["today", "Today"],
    ["yesterday", "Yesterday"],
    ["week", "This Week"],
    ["month", "This Month"],
    ["last", "Last Month"],
    ["fiscal", "Financial Year (April–March)"],
    ["custom", "Custom Date Range"],
  ];
  return panel(
    "Filters",
    form(
      report ? "report-filter" : "profile-filter",
      staffList([
        report
          ? select("Report", "report", Object.entries(reportTypes), report)
          : "",
        select("Period", "period", periods, filters.period),
        field("From", "from", filters.from, "date"),
        field("To", "to", filters.to, "date"),
        agents.length
          ? select(
              "Partner",
              "agent",
              agentOptions(agents, "All partners"),
              filters.agent,
            )
          : "",
        field("Project", "project", filters.project),
        field("Plot", "plot", filters.plot),
        select(
          "Commission status",
          "status",
          [["", "All statuses"], ...statuses],
          filters.status,
        ),
        select(
          "Payment method",
          "method",
          [["", "All methods"], ...methods],
          filters.method,
        ),
      ]),
      "Apply filters",
    ),
  );
}

function profileFields(agent, { agents, settings }) {
  const effective =
    agent?.rate == null ? percent(settings.defaultRate) : percent(agent.rate);
  return staffList([
    field("Full name", "name", agent?.name, "text", "required maxlength=140"),
    field(
      "Mobile number",
      "mobile",
      agent?.mobile,
      "tel",
      "required maxlength=24",
    ),
    field("Email", "email", agent?.email, "email", "maxlength=160"),
    field(
      "Joining date",
      "joined",
      agent?.joined || dateISO(),
      "date",
      "required",
    ),
    select(
      "Designation",
      "designation",
      ["Sales Partner", "Broker", "Channel Partner"],
      agent?.designation,
    ),
    select("Parent partner", "sponsorId", [
      ["", "None (independent partner)"],
      ...agents
        .filter((partner) => partner.id !== agent?.id)
        .map((partner) => [partner.id, partner.name + " (" + partner.id + ")"]),
    ], agent?.sponsorId ?? ""),
    field(
      "Commission percentage",
      "rate",
      value(agent?.rate),
      "number",
      `min="0" max="100" step=".01" placeholder="Inherited · ${esc(effective)}"`,
    ),
    field("Bank name", "bankName", agent?.bankName, "text", "maxlength=120"),
    field("Account holder", "holder", agent?.holder, "text", "maxlength=140"),
    field(
      "Bank account number",
      "bankNumber",
      agent?.bankNumber,
      "text",
      "inputmode=numeric maxlength=30",
    ),
    field("IFSC code", "ifsc", agent?.ifsc, "text", "maxlength=11"),
    field("UPI ID", "upi", agent?.upi, "text", "maxlength=120"),
    notes("Address", "address", agent?.address, "maxlength=350"),
  ]);
}

export function mountSalesCommission(
  root,
  { section, admin, selectedPartnerId, api, notify, renderContent, signal },
) {
  const state = {
    data: null,
    tables: {},
    profile: selectedPartnerId || "",
    assignment: "",
    settlement: "",
    dialog: null,
    credential: null,
    month: "",
    filters: {},
    report: "sales",
    profileFilters: {},
  };
  const table = tables(state);
  let busy = false;
  const saleTable = (key, sales, actions = false) =>
    table(
      key,
      "Plot sales",
      [
        "Partner",
        "Project / Block",
        "Plot / Area",
        "Customer",
        "Booked",
        "Sold",
        "Gross",
        "Discount",
        "Refunds",
        "Sale value",
        "Development charges",
        "Customer paid",
        "Commission base",
        "Outstanding",
        "Rate",
        "Commission earned",
        "Commission paid",
        "Pending",
        "Sale status",
        "Commission status",
        ...(actions ? ["Actions"] : []),
      ],
      sales.map((sale) => [
        sale.agentName + " (" + sale.agentId + ")",
        [sale.project, sale.block].filter(Boolean).join(" / "),
        cell(
          <>
            {[sale.plotNumber, sale.area ? sale.area + " sq ft" : ""].filter(Boolean).join(" / ")}
            <EditSizeButton id={sale.plotId} />
          </>,
          sale.plotNumber,
        ),
        [sale.customer, sale.customerContact].filter(Boolean).join(" · "),
        sale.bookedDate,
        sale.soldDate,
        monetaryCell(sale.total),
        monetaryCell(sale.discount),
        monetaryCell(sale.refund),
        monetaryCell(sale.net),
        monetaryCell(sale.developmentCharges || 0),
        monetaryCell(sale.received),
        monetaryCell(sale.commissionBase),
        monetaryCell(sale.outstanding),
        percentageCell(sale.rate),
        monetaryCell(sale.earned),
        monetaryCell(sale.paid),
        monetaryCell(sale.pending),
        sale.saleStatus,
        cell(badge(sale.status), sale.status),
        ...(actions
          ? [
              cell(
                staffList([
                  control("Edit assignment", "edit-assignment", sale.id),
                  sale.registeredBooking && registrationButton(sale.bookingId),
                ]),
              ),
            ]
          : []),
      ]),
    );
  const paymentTable = (key, rows) =>
    table(
      key,
      "Commission payment history",
      [
        "Date",
        "Transaction",
        "Partner",
        "Project / Plot",
        "Method",
        "Reference",
        "Amount",
        "Recorded by",
        "Notes",
        "Actions",
      ],
      rows.map((payment) => [
        payment.date,
        payment.id,
        state.data.agents.find((agent) => agent.id === payment.agentId)?.name ||
          payment.agentId,
        [payment.project, payment.plotNumber].filter(Boolean).join(" / "),
        payment.method,
        payment.reference,
        monetaryCell(payment.amount),
        payment.by,
        payment.notes,
        cell(
          staffList([
            control("Receipt", "receipt", payment.id),
            admin &&
            payment.amount > 0 &&
            !state.data.payments.some((item) => item.reversalOf === payment.id)
              ? control("Reverse", "reverse", payment.id, "danger")
              : "",
          ]),
        ),
      ]),
    );
  function accountTable() {
    return table(
      "accounts",
      "Login accounts",
      [
        "Partner",
        "Login ID",
        "Created",
        "Last login",
        "Status",
        "Actions",
      ],
      state.data.agents.map((agent) => [
        agent.name + " (" + agent.id + ")",
        agent.username,
        dateDisplay(agent.accountCreated),
        dateTime(agent.lastLogin),
        cell(
          badge(agent.active ? "Active" : "Inactive"),
          agent.active ? "Active" : "Inactive",
        ),
        cell(
          staffList([
            <OpenPartnerButton id={agent.id} name={agent.name} />,
            control("Copy login ID", "copy-login", agent.id),
            control("View password", "view-password", agent.id),
            control("Temporary password", "temp", agent.id),
            control("Reset password", "reset", agent.id),
            control(
              agent.active ? "Deactivate" : "Activate",
              "active",
              agent.id,
            ),
          ]),
        ),
      ]),
    );
  }
  function taskTable(tasks) {
    const names = new Map(state.data.agents.map((agent) => [agent.id, agent.name]));
    return table(
      "tasks",
      admin ? "Assigned tasks" : "My tasks",
      [...(admin ? ["Partner"] : []), "Task", "Details", "Due", "Status", "Actions"],
      tasks.map((task) => [
        ...(admin ? [names.get(task.agentId) + " (" + task.agentId + ")"] : []),
        task.title,
        task.details || "—",
        dateDisplay(task.due),
        cell(badge(task.status), task.status),
        cell(
          staffList([
            task.status === "Done"
              ? control("Mark pending", "task-reopen", task.id)
              : control("Mark done", "task-done", task.id),
            admin ? control("Delete", "task-delete", task.id) : "",
          ]),
        ),
      ]),
    );
  }
  const motivationPanel = () =>
    panel(
      "Today's motivation",
      <>
        <p className="daily-line">{state.data.motivation.text}</p>
        <p className="hint">
          {"Day " + state.data.motivation.day + " of " + state.data.motivation.of}
        </p>
      </>,
    );
  function agentProfile(agent) {
    const data = {
      agents: [agent],
      assignments: state.data.assignments.filter(
        (sale) => sale.agentId === agent.id,
      ),
      payments: state.data.payments.filter(
        (payment) => payment.agentId === agent.id,
      ),
    };
    const filtered = filterSales(data, state.profileFilters);
    const totals = partnerAccountTotals(data.assignments, data.payments);
    const parent = state.data.agents.find((item) => item.id === agent.sponsorId);
    const coPartners = state.data.agents.filter((item) => item.sponsorId === agent.id);
    const pairs = [
      ["Partner ID", agent.id],
      ["Mobile", agent.mobile],
      ["Email", agent.email],
      ["Address", agent.address],
      ["Joined", showDate(agent.joined)],
      ["Designation", agent.sponsorId ? "Co Partner" : agent.designation],
      ["Login ID", agent.username],
      ["Account created", dateDisplay(agent.accountCreated)],
      ["Last login", dateTime(agent.lastLogin)],
      ["Default rate", percent(agent.rate)],
      ["Account status", agent.active ? "Active" : "Inactive"],
    ];
    return staffList([
      panel(
        agent.name,
        <dl className="sales-profile">
          {staffChild(
            staffList(
              pairs.map(([label, value]) => (
                <div>
                  <dt>{asText(label)}</dt>
                  <dd>{asText(value || "—")}</dd>
                </div>
              )),
            ),
          )}
        </dl>,
      ),
      <div className="sales-account-summary">
        {panel("Sales performance", accountFigures([
          ["Assigned plots", totals.plots],
          ["Plots sold", totals.sold],
          ["Total plot area", totals.area.toLocaleString("en-IN") + " sq ft"],
          ["Total customer cost", money(totals.customerTotal)],
          ["Customer payments received", money(totals.received)],
          ["Customer balance remaining", money(totals.balance)],
          ["Customer payment percentage", totals.collectedPercent],
        ]))}
        {panel("Commission and payouts", accountFigures([
          ["Commission earned on customer payments", money(totals.generated)],
          ["Commission paid to partner (net)", money(totals.paid)],
          ["Commission remaining", money(totals.pending)],
          ["Commission payable now", money(totals.payable)],
          ["Commission recoverable", money(totals.recovery)],
        ]))}
      </div>,
      parent && panel("Parent partner", control(parent.name, "profile", parent.id)),
      coPartners.length > 0 && panel("Co-partners", staffList(coPartners.map((item) => control(item.name, "profile", item.id)))),
      filterForm(state.profileFilters, []),
      chart(filtered.sales, state.month),
      table(
        "project-profile",
        "Project-wise sales",
        ["Project", "Booked", "Sold", "Revenue", "Commission paid"],
        rollup(filtered.sales, (sale) => sale.project).map((row) => [
          row.label,
          row.booked,
          row.sold,
          monetaryCell(row.revenue),
          monetaryCell(row.paid),
        ]),
      ),
      saleTable("profile-sales", filtered.sales),
      paymentTable("profile-payments", filtered.payments),
    ]);
  }
  function assignmentForm() {
    const data = state.data,
      existing = data.assignments.find((sale) => sale.id === state.assignment);
    const taken = new Set(
      data.assignments.flatMap((sale) => [sale.sourceKey, sale.key]),
    );
    const options = data.inventory.filter(
      (source) =>
        source.registeredBooking &&
        source.saleStatus !== "Cancelled" &&
        (!taken.has(source.key) || source.key === existing?.sourceKey),
    );
    const sourceField = existing
      ? field(
          existing.registeredBooking ? "Registration booking" : "Plot sale",
          "display",
          existing.project + " / " + existing.plotNumber,
          "text",
          "readonly",
        )
      : staffList([
          field(
            "Find by project, plot or customer",
            "sourceQuery",
            "",
            "search",
            'data-sales-filter="sourceKey"',
          ),
          select(
            "Registration booking",
            "sourceKey",
            [
              ["", "Select a saved registration"],
              ...options.map((source) => [
                source.key,
                [
                  source.project,
                  source.block,
                  source.plotNumber,
                  source.customer,
                  source.saleStatus,
                ]
                  .filter(Boolean)
                  .join(" / "),
              ]),
            ],
            "",
            "required",
          ),
        ]);
    const agents = data.agents.filter(
      (agent) => agent.active || agent.id === existing?.agentId,
    );
    return panel(
      existing ? "Edit sales assignment" : "Assign a sales partner",
      form(
        "assignment",
        staffList([
          sourceField,
          field(
            "Find a partner",
            "agentQuery",
            "",
            "search",
            'data-sales-filter="agentId"',
          ),
          select(
            "Sales partner",
            "agentId",
            agentOptions(agents),
            existing?.agentId,
            "required",
          ),
          field(
            "Discount (₹)",
            "discount",
            value(existing?.discount),
            "number",
            'min=0 step=".01"',
          ),
          field(
            "Manual override (%)",
            "override",
            value(existing?.override),
            "number",
            'min=0 max=100 step=".01"',
          ),
          field(
            "Or commission per sq ft (₹)",
            "perSqft",
            value(existing?.perSqft),
            "number",
            'min=0 step=".01"',
          ),
          notes(
            "Reason for discount, override or reassignment",
            "adjustment",
            existing?.adjustment,
            "maxlength=500",
          ),
          <output
            className="plot-field full sales-preview"
            data-sales-preview=""
            aria-live="polite"
          />,
        ]),
        "Save assignment",
        existing?.id,
      ),
      existing ? (
        control("New assignment", "new-assignment")
      ) : (
        <a className="btn btn-outline btn-small" href="#registration">
          New registration
        </a>
      ),
    );
  }
  function availableTransactions() {
    const assigned = new Set(state.data.assignments.map((sale) => sale.key));
    return table(
      "available-transactions",
      "Unassigned registrations",
      [
        "Project",
        "Block",
        "Plot",
        "Customer",
        "Sale value",
        "Status",
        "Registration",
      ],
      state.data.inventory
        .filter(
          (source) =>
            source.registeredBooking &&
            !assigned.has(source.key) &&
            source.saleStatus !== "Cancelled",
        )
        .map((source) => [
          source.project,
          source.block,
          source.plotNumber,
          source.customer,
          monetaryCell(source.registrationTotal),
          source.saleStatus,
          cell(registrationButton(source.bookingId), source.bookingId),
        ]),
    );
  }
  function commissionTable() {
    return table(
      "commissions",
      "Commission register",
      [
        "Partner",
        "Project",
        "Plot",
        "Customer paid",
        "Commission base",
        "Rate",
        "Commission earned",
        "Commission paid",
        "Pending",
        "Payable now",
        "Recoverable",
        "Status",
        "Actions",
      ],
      state.data.assignments.map((sale) => [
        sale.agentName,
        sale.project,
        sale.plotNumber,
        monetaryCell(sale.received),
        monetaryCell(sale.commissionBase),
        percentageCell(sale.rate),
        monetaryCell(sale.earned),
        monetaryCell(sale.paid),
        monetaryCell(sale.pending),
        monetaryCell(sale.payable),
        monetaryCell(sale.recovery),
        cell(badge(sale.status), sale.status),
        cell(control("Review", "review", sale.id)),
      ]),
    );
  }
  function paymentForm() {
    const payable = state.data.assignments.filter((sale) => sale.payable > 0);
    if (!payable.length)
      return panel(
        "Record commission payment",
        <div className="empty">
          Approved commissions with an eligible balance appear here.
        </div>,
      );
    return panel(
      "Record commission payment",
      form(
        "payment",
        staffList([
          select(
            "Approved commission",
            "id",
            [
              ["", "Select a commission"],
              ...payable.map((sale) => [
                sale.id,
                `${sale.agentName} · ${sale.project} / ${sale.plotNumber} (${money(sale.payable)})`,
              ]),
            ],
            state.settlement,
            "required",
          ),
          field(
            "Amount (₹)",
            "amount",
            "",
            "number",
            'required min=".01" step=".01"',
          ),
          select("Payment method", "method", methods),
          field("Payment date", "date", dateISO(), "date", "required"),
          field("Reference number", "reference", "", "text", "maxlength=140"),
          notes("Notes", "notes", "", "maxlength=500"),
        ]),
        "Record payment",
      ),
    );
  }
  function settingsForm() {
    const settings = state.data.settings;
    const draft = state.settingsDraft;
    const rows =
      draft?.rows ??
      Object.entries(settings.projects).map(([project, rate]) => ({
        project,
        rate: value(rate),
      }));
    rows.push({ project: "", rate: "" });
    return panel(
      "Commission settings",
      form(
        "settings",
        staffList([
          field(
            "Global default (%)",
            "defaultRate",
            draft?.defaultRate ?? value(settings.defaultRate),
            "number",
            'required min=0 max=100 step=".01"',
          ),
          select(
            "Commission payable",
            "policy",
            policies,
            draft?.policy ?? settings.policy,
          ),
          <fieldset className="sales-project-rates full">
            <legend>Project rates</legend>
            <div data-sales-rates="">
              {staffChild(staffList(rows.map(projectRateRow)))}
            </div>
            {staffChild(control("Add project rate", "add-rate"))}
          </fieldset>,
        ]),
        "Save settings",
      ),
    );
  }
  const projectRateRow = (row) => (
    <div className="sales-rate-row">
      {staffChild(field("Project name", "project", row.project))}
      {staffChild(
        field(
          "Commission (%)",
          "projectRate",
          row.rate,
          "number",
          'min=0 max=100 step=".01"',
        ),
      )}
      {staffChild(control("Remove", "remove-rate"))}
    </div>
  );
  function dialogContent() {
    if (!state.dialog) return "";
    const dialog = state.dialog,
      data = state.data;
    if (dialog.type === "review") {
      const sale = data.assignments.find((item) => item.id === dialog.id);
      return (
        <>
          <h2>Review commission</h2>
          <p className="hint">
            {asText(sale.agentName)}
            {" · "}
            {asText(sale.project)}
            {" / "}
            {asText(sale.plotNumber)}
            {" · "}
            {asText(percent(sale.rate))}
            {" ("}
            {asText(sale.basis)}
            {") · "}
            {asText(money(sale.earned))}
            {" generated · "}
            {asText(money(sale.payable))}
            {" payable"}
          </p>{" "}
          {staffChild(
            sale.adjustment ? (
              <p className="hint">
                {"Adjustment: "}
                {asText(sale.adjustment)}
              </p>
            ) : (
              ""
            ),
          )}{" "}
          {staffChild(
            form(
              "commission-state",
              staffList([
                select(
                  "Decision",
                  "decision",
                  [
                    "Approved",
                    "On Hold",
                    "Rejected",
                    "Cancelled",
                    "Pending Approval",
                  ],
                  sale.state,
                ),
                notes(
                  "Reason for hold, rejection, cancellation or releasing approval",
                  "reason",
                  sale.reason,
                  "maxlength=500",
                ),
              ]),
              "Save decision",
              sale.id,
            ),
          )}{" "}
          {staffChild(
            form(
              "refund",
              staffList([
                field(
                  "Total customer refunds (₹)",
                  "amount",
                  value(sale.refund),
                  "number",
                  'min=0 step=".01" required',
                ),
                notes("Refund reason", "reason", "", "required maxlength=500"),
              ]),
              "Update commission refund",
              sale.id,
            ),
          )}
        </>
      );
    }
    const agent = data.agents.find((item) => item.id === dialog.id);
    if (dialog.type === "active")
      return (
        <>
          <h2>
            {staffChild(agent.active ? "Deactivate" : "Activate")}
            {" account"}
          </h2>
          <p>{asText(agent.name)}</p>
          {staffChild(
            form(
              "agent-active",
              "",
              agent.active ? "Deactivate" : "Activate",
              agent.id,
            ),
          )}
        </>
      );
    if (dialog.type === "temp" || dialog.type === "reset")
      return (
        <>
          <h2>Reset partner password</h2>
          <p>
            Existing sign-ins will be ended. The partner must change the
            temporary password after signing in.
          </p>{" "}
          {staffChild(
            form(
              "reset-agent",
              dialog.type === "reset"
                ? field(
                    "Temporary password",
                    "password",
                    "",
                    "password",
                    'minlength=8 maxlength=128 autocomplete="new-password" placeholder="Leave blank to generate"',
                  )
                : "",
              "Reset password",
              agent.id,
            ),
          )}
        </>
      );
    if (dialog.type === "reverse")
      return (
        <>
          <h2>Record payment reversal</h2>
          <p>Use this after the payment has been returned or reversed.</p>{" "}
          {staffChild(
            form(
              "reverse-payment",
              notes("Reason", "reason", "", "required maxlength=500"),
              "Record reversal",
              dialog.id,
            ),
          )}
        </>
      );
    return "";
  }
  function render() {
    if (!root.isConnected) return;
    const data = state.data;
    if (!data) {
      renderContent(
        <div className="panel panel-body sales-skeleton" role="status">
          Loading sales and commission records…
        </div>,
      );
      return;
    }
    let content;
    if (!admin && section !== "reports")
      content =
        section === "overview"
          ? staffList([
              motivationPanel(),
              taskTable(data.tasks),
              <AssociatePlotGraphs agents={data.agents} sales={data.assignments} />,
              agentProfile(data.agents[0]),
            ])
          : agentProfile(data.agents[0]);
    else if (section === "overview") {
      const assigned = new Set(
        data.assignments.flatMap((sale) => [sale.key, sale.sourceKey]),
      );
      const visibleSales = [
        ...data.assignments,
        ...data.inventory
          .filter(
            (source) => source.registeredBooking && !assigned.has(source.key),
          )
          .map((source) => ({
            ...source,
            status: source.saleStatus,
            net: source.registrationTotal,
            earned: 0,
            paid: 0,
            pending: 0,
            recovery: 0,
          })),
      ];
      const total = summarize(visibleSales),
        monthSales = filterSales(
          { ...data, assignments: visibleSales },
          { period: "month" },
        ).sales,
        monthly = summarize(monthSales),
        top = topAgent(data.assignments),
        list = salesBehind(visibleSales);
      const partnerItems = (agents) =>
        agents.map((agent) => ({
          key: agent.id,
          title: agent.name,
          info: [agent.id, agent.mobile],
          status: agent.active ? "Active" : "Inactive",
          open: () => openPartnerAccount(agent.id, api).catch((error) => notify(error.message, "error")),
        }));
      content = staffList([
        cards([
          ["Total sales partners", data.agents.length, partnerItems(data.agents)],
          [
            "Active sales partners",
            data.agents.filter((agent) => agent.active).length,
            partnerItems(data.agents.filter((agent) => agent.active)),
          ],
          ["Total plots sold", total.sold, list.sold],
          ["Total sales revenue", money(total.revenue), list.revenue],
          ["Commission generated", money(total.generated), list.generated],
          ["Commission paid", money(total.paid), list.paid],
          ["Pending commission", money(total.pending), list.pending],
          ["Monthly sales", money(monthly.revenue), salesBehind(monthSales).revenue],
          [
            "Top performing partner",
            top?.label || "—",
            partnerItems(data.agents.filter((agent) => top?.label === agent.name + " (" + agent.id + ")")),
          ],
        ]),
        <AssociatePlotGraphs
          agents={data.agents}
          sales={data.assignments}
          unassigned={
            data.inventory.filter(
              (source) => source.saleStatus === "Sold" && !assigned.has(source.key),
            ).length
          }
        />,
        chart(visibleSales, state.month),
      ]);
    } else if (section === "agents") {
      const agent = data.agents.find((item) => item.id === state.profile);
      content = agent
        ? staffList([
            control("All partners", "agents-back"),
            <OpenPartnerButton id={agent.id} name={agent.name} />,
            agentProfile(agent),
            taskTable(data.tasks.filter((task) => task.agentId === agent.id)),
            panel(
              "Edit partner",
              form(
                "edit-agent",
                profileFields(agent, data),
                "Save profile",
                agent.id,
              ),
            ),
          ])
        : table(
            "agents",
            "Partners & Co Partners",
            [
              "Partner",
              "Designation",
              "Parent partner",
              "Rate",
              "Customer paid",
              "Customer balance",
              "Commission earned",
              "Commission paid",
              "Commission remaining",
              "Payable now",
              "Status",
              "Actions",
            ],
            data.agents.map((item) => {
              const totals = partnerAccountTotals(
                data.assignments.filter((sale) => sale.agentId === item.id),
                data.payments.filter((payment) => payment.agentId === item.id),
              );
              return [
                item.name + " (" + item.id + ")",
                item.sponsorId ? "Co Partner" : item.designation,
                data.agents.find((partner) => partner.id === item.sponsorId)?.name || "",
                percentageCell(item.rate),
                monetaryCell(totals.received),
                monetaryCell(totals.balance),
                monetaryCell(totals.generated),
                monetaryCell(totals.paid),
                monetaryCell(totals.pending),
                monetaryCell(totals.payable),
                cell(
                  badge(item.active ? "Active" : "Inactive"),
                  item.active ? "Active" : "Inactive",
                ),
                cell(
                  staffList([
                    <OpenPartnerButton id={item.id} name={item.name} />,
                    control("View details", "profile", item.id),
                    control("Account", "account", item.id),
                    control(item.active ? "Deactivate" : "Activate", "active", item.id),
                  ]),
                ),
              ];
            }),
          );
    } else if (section === "tasks")
      content = staffList([
        panel(
          "Assign a task",
          form(
            "add-task",
            staffList([
              select("Partner", "agentId", [
                ["all", "All active partners"],
                ...data.agents.map((item) => [item.id, item.name + " (" + item.id + ")"]),
              ]),
              field("Task", "title", "", "text", "required maxlength=140"),
              field("Due date", "due", "", "date"),
              notes("Details", "details", "", "maxlength=500"),
            ]),
            "Assign task",
          ),
        ),
        taskTable(data.tasks),
        motivationPanel(),
      ]);
    else if (section === "create")
      content = panel(
        "Create partner account",
        form(
          "create-agent",
          staffList([
            profileFields(null, data),
            <p className="hint">
              Login ID is generated from the first and last name initials and
              the last 4 mobile digits (for example, Shivam Yadav: SY5604).
              The initial password is the full 10-digit mobile number.
            </p>,
          ]),
          "Create partner",
        ),
      );
    else if (section === "accounts") content = accountTable();
    else if (section === "tracking")
      content = staffList([
        assignmentForm(),
        saleTable("assigned-sales", data.assignments, true),
        availableTransactions(),
      ]);
    else if (section === "commissions") content = commissionTable();
    else if (section === "payments")
      content = staffList([
        paymentForm(),
        paymentTable("payments", data.payments),
      ]);
    else if (section === "settings")
      content = staffList([
        settingsForm(),
        table(
          "audit",
          "Commission audit history",
          ["Date", "Action", "Administrator", "Record", "Details"],
          data.audit.map((item) => [
            cell(showDateTime(item.at), item.at),
            item.action.replace(/^(Agent|Associate) (created|edited)$/, "Partner $2"),
            item.by,
            cell(
              <>
                {{ agent: "Partner", "partner-portal": "Partner portal", assignment: "Sale", payment: "Payment", task: "Task", settings: "Settings" }[item.entity] || item.entity}
                {item.entityId && item.entityId !== "global" && <small className="cell-sub"><ShortId id={item.entityId} /></small>}
              </>,
              item.entity + " " + item.entityId,
            ),
            cell(changeSummary(item.after), item.after ? JSON.stringify(item.after) : ""),
          ]),
        ),
      ]);
    else {
      const report = makeReport(data, state.filters, state.report);
      const exports = (
        <div className="action-row">
          {staffChild(control("Excel", "excel"))}
          {staffChild(control("Download PDF", "pdf"))}
          {staffChild(control("Print", "print"))}
        </div>
      );
      content = staffList([
        filterForm(state.filters, admin ? data.agents : [], state.report),
        exports,
        table(
          "report",
          report.title,
          report.columns,
          report.rows.map((row) =>
            row.map((value, index) =>
              typeof value === "number" && report.columns[index].includes("(₹)")
                ? monetaryCell(Math.round(value * 100))
                : value,
            ),
          ),
        ),
      ]);
    }
    const credential = state.credential;
    const secret = credential
      ? panel(
          "Partner login",
          <>
            <p>
              {"Login ID: "}
              <strong>{asText(credential.username)}</strong>
            </p>
            <p>
              <label>
                {"Password "}
                <input
                  className="search"
                  data-sales-secret=""
                  type="password"
                  readOnly
                  defaultValue={asText(credential.password)}
                />
              </label>
            </p>
            <div className="action-row">
              {staffChild(control("Show password", "show-secret"))}
              {staffChild(control("Copy password", "copy-secret"))}
              {staffChild(
                control("Copy login ID", "copy-credential-login"),
              )}{" "}
              {staffChild(control("Dismiss", "dismiss-secret"))}
            </div>
          </>,
        )
      : "";
    renderContent(
      staffList([
        secret,
        content,
        state.dialog ? (
          <dialog className="sales-dialog">
            <button
              className="btn btn-outline btn-small"
              type="button"
              data-sales-action="close"
            >
              Close
            </button>
            {staffChild(dialogContent())}
          </dialog>
        ) : (
          ""
        ),
      ]),
    );
    root.querySelector("dialog")?.showModal();
    updatePreview();
  }
  const updatePreview = () => {
    const fields = root.querySelector('[data-sales-form="assignment"]');
    if (!fields) return;
    const existing = state.data.assignments.find(
      (sale) => sale.id === state.assignment,
    );
    const source =
      existing?.source ||
      state.data.inventory.find(
        (row) => row.key === fields.elements.sourceKey?.value,
      );
    const agent = state.data.agents.find(
      (row) => row.id === fields.elements.agentId.value,
    );
    const projects = state.data.settings.projects;
    const projectKey = source?.project.toLowerCase();
    const rate =
      fields.elements.override.value !== ""
        ? Number(fields.elements.override.value) * 100
        : (agent?.rate ??
          (projectKey && Object.hasOwn(projects, projectKey)
            ? projects[projectKey]
            : undefined) ??
          state.data.settings.defaultRate);
    const perSqft = fields.elements.perSqft.value;
    if (source && agent && perSqft !== "") {
      const base = ((existing ? source.total : source.registrationTotal) || 0) - Math.round(Number(fields.elements.discount.value) * 100);
      const fixed = Math.round(Number(perSqft) * 100 * (Number(source.area) || 0));
      fields.querySelector("[data-sales-preview]").textContent =
        `Estimated commission: ${money(fixed)} (₹${perSqft} × ${Number(source.area) || 0} sq ft)` +
        (base > 0 ? " at " + percent(Math.round((fixed * 10000) / base)) : "");
      return;
    }
    const amount = Math.max(
      0,
      ((existing ? source?.total : source?.registrationTotal) || 0) -
        Math.round(Number(fields.elements.discount.value) * 100) -
        (existing?.refund || 0),
    );
    fields.querySelector("[data-sales-preview]").textContent =
      source && agent && Number.isFinite(rate)
        ? "Estimated commission: " +
          money(Math.round((amount * rate) / 10000)) +
          " at " +
          percent(rate)
        : "Select a registration and partner to preview commission.";
  };
  function failUi(error) {
    if (root.isConnected) notify(error.message, "error");
  }
  async function refresh() {
    state.data = await api("/api/sales-commission");
    render();
  }
  // Somebody else saved something: show it, unless a form is open here.
  window.addEventListener(updateEvent, () => {
    if (state.data && !busy && !state.dialog) refresh().catch(() => {});
  }, { signal });
  async function send(payload) {
    const result = await api("/api/sales-commission", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (result.credential) state.credential = result.credential;
    state.dialog = null;
    if (payload.action === "settings") state.settingsDraft = undefined;
    if (payload.action === "assignment") state.assignment = "";
    await refresh();
    if (root.isConnected) notify("Sales records saved.");
  }

  function updateRates(removeRow) {
    const fields = root.querySelector('[data-sales-form="settings"]');
    state.settingsDraft = {
      defaultRate: fields.elements.defaultRate.value,
      policy: fields.elements.policy.value,
      rows: [...fields.querySelectorAll(".sales-rate-row")]
        .filter((row) => row !== removeRow)
        .map((row) => ({
          project: row.querySelector('[name="project"]').value,
          rate: row.querySelector('[name="projectRate"]').value,
        })),
    };
    if (!removeRow) state.settingsDraft.rows.push({ project: "", rate: "" });
    render();
  }

  root.addEventListener(
    "input",
    (event) => {
      const input = event.target;
      const filter = input.dataset.salesFilter;
      if (filter) {
        const select = input.form.elements[filter],
          text = input.value.trim().toLowerCase();
        for (const option of select.options)
          option.hidden = Boolean(
            option.value &&
            option.value !== select.value &&
            !option.textContent.toLowerCase().includes(text),
          );
      }
      if (input.closest('[data-sales-form="assignment"]')) updatePreview();
    },
    { signal },
  );
  root.addEventListener(
    "close",
    (event) => {
      if (event.target.matches("dialog")) {
        state.dialog = null;
        render();
      }
    },
    { signal, capture: true },
  );
  root.addEventListener(
    "submit",
    async (event) => {
      const element = event.target,
        action = element.dataset.salesForm;
      if (!action) return;
      event.preventDefault();
      if (busy || !element.reportValidity()) return;
      const entries = new FormData(element),
        payload = Object.fromEntries(entries);
      const id = element.dataset.id;
      if (action === "profile-filter" || action === "report-filter") {
        if (
          payload.period === "custom" &&
          payload.from &&
          payload.to &&
          payload.from > payload.to
        ) {
          failUi(new Error("The end date must follow the start date."));
          return;
        }
        if (action === "profile-filter") state.profileFilters = payload;
        else {
          state.filters = payload;
          state.report = payload.report;
        }
        state.tables = {};
        render();
        return;
      }
      if (action === "table-search") {
        Object.assign(state.tables[id], { page: 0, query: payload.query });
        render();
        return;
      }
      if (action === "settings") {
        const rates = entries.getAll("projectRate");
        payload.projects = entries
          .getAll("project")
          .map((project, index) => ({ project, rate: rates[index] }))
          .filter((row) => row.project.trim() || row.rate);
      }
      if (id) payload.id = id;
      if (action === "agent-active")
        payload.active = !state.data.agents.find((agent) => agent.id === id)
          .active;
      if (action === "reverse-payment") {
        const payment = state.data.payments.find((item) => item.id === id);
        payload.id = payment.assignmentId;
        payload.paymentId = id;
      }
      if (action === "payment" || action === "reverse-payment")
        payload.requestId = element.dataset.request ||= idForRequest();
      busy = true;
      const button = event.submitter;
      if (button) button.disabled = true;
      try {
        await send({ ...payload, action });
        if (action === "create-agent" && root.isConnected)
          root.querySelector('[data-sales-form="create-agent"]')?.reset();
      } catch (error) {
        failUi(error);
      } finally {
        busy = false;
        if (button) button.disabled = false;
      }
    },
    { signal },
  );
  root.addEventListener(
    "click",
    async (event) => {
      const button = event.target.closest("[data-sales-action]");
      if (!button) return;
      const { salesAction: action, id, index } = button.dataset;
      try {
        if (action === "view-password") {
          const result = await api("/api/sales-commission", {
            method: "POST",
            body: JSON.stringify({ action: "reveal-password", id }),
          });
          state.credential = result.credential;
          render();
          root.querySelector("[data-sales-secret]")?.scrollIntoView({ block: "center" });
          return;
        }
        if (["task-done", "task-reopen", "task-delete"].includes(action)) {
          await send(
            action === "task-delete"
              ? { action: "delete-task", id }
              : { action: "task-status", id, status: action === "task-done" ? "Done" : "Pending" },
          );
          return;
        }
        if (action === "sort") {
          const item = state.tables[id];
          item.reverse = item.sort === Number(index) ? !item.reverse : false;
          item.sort = Number(index);
          item.page = 0;
        } else if (action === "page-prev" || action === "page-next")
          state.tables[id].page += action === "page-prev" ? -1 : 1;
        else if (action === "month") state.month = id;
        else if (action === "profile" || action === "agents-back") {
          state.profile = action === "profile" ? id : "";
          state.profileFilters = {};
        } else if (action === "account") {
          location.hash = salesModulePrefix + "accounts";
          return;
        } else if (action === "edit-assignment" || action === "new-assignment")
          state.assignment = action === "edit-assignment" ? id : "";
        else if (
          ["review", "temp", "reset", "active", "reverse"].includes(action)
        )
          state.dialog = { type: action, id };
        else if (action === "close") state.dialog = null;
        else if (action === "dismiss-secret") state.credential = null;
        else if (action === "show-secret") {
          const input = root.querySelector("[data-sales-secret]");
          const show = input.type === "password";
          input.type = show ? "text" : "password";
          button.textContent = show ? "Hide password" : "Show password";
          return;
        } else if (action.startsWith("copy-")) {
          const credential = state.credential;
          const text =
            action === "copy-login"
              ? state.data.agents.find((agent) => agent.id === id)?.username
              : action === "copy-secret"
                ? credential?.password
                : credential?.username;
          if (!text) throw new Error("There is nothing to copy.");
          if (navigator.clipboard && window.isSecureContext)
            await navigator.clipboard.writeText(text);
          else {
            const copy = document.createElement("textarea");
            copy.value = text;
            copy.setAttribute("readonly", "");
            copy.style.position = "fixed";
            copy.style.opacity = "0";
            root.append(copy);
            copy.select();
            try {
              if (!document.execCommand("copy"))
                throw new Error("Your browser did not grant clipboard access.");
            } finally {
              copy.remove();
            }
          }
          notify("Copied.");
          return;
        } else if (action === "add-rate") {
          updateRates();
          return;
        } else if (action === "remove-rate") {
          updateRates(button.closest(".sales-rate-row"));
          return;
        } else if (action === "receipt") {
          const payment = state.data.payments.find((item) => item.id === id),
            sale = state.data.assignments.find(
              (item) => item.id === payment.assignmentId,
            );
          await exportSalesPdf(
            {
              title:
                payment.amount < 0
                  ? "Commission reversal receipt"
                  : "Commission payment receipt",
              columns: ["Field", "Value"],
              moneyField: "Amount",
              rows: [
                ["Transaction ID", payment.id],
                [
                  "Partner",
                  state.data.agents.find(
                    (agent) => agent.id === payment.agentId,
                  )?.name || payment.agentId,
                ],
                ["Project", payment.project || sale?.project],
                ["Plot", payment.plotNumber || sale?.plotNumber],
                ["Date", payment.date],
                ["Amount", money(payment.amount)],
                ["Method", payment.method],
                ["Reference", payment.reference],
                ["Recorded by", payment.by],
                ["Notes", payment.notes],
              ],
            },
            "commission-" + id + ".pdf",
          );
          return;
        } else if (["excel", "pdf", "print"].includes(action)) {
          const report = makeReport(state.data, state.filters, state.report);
          if (action === "excel") exportSalesExcel(report);
          else {
            const formatted = {
              ...report,
              rows: report.rows.map((row) =>
                row.map((item, index) =>
                  typeof item === "number" &&
                  report.columns[index].includes("(₹)")
                    ? money(Math.round(item * 100))
                    : item,
                ),
              ),
            };
            if (action === "pdf") await exportSalesPdf(formatted);
            else printSalesReport(formatted);
          }
          return;
        } else return;
        render();
        if (action === "edit-assignment")
          root
            .querySelector('[data-sales-form="assignment"]')
            ?.scrollIntoView({ block: "center" });
      } catch (error) {
        failUi(error);
      }
    },
    { signal },
  );
  render();
  refresh().catch((error) => {
    if (root.isConnected)
      renderContent(
        panel(
          "Sales and commission",
          <div className="empty">{asText(error.message)}</div>,
        ),
      );
  });
}



