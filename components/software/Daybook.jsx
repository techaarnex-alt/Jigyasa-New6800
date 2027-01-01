import { useState } from "react";
import { PagedTable } from "./Paged.jsx";
import { showDate } from "./cellValue.jsx";
import { PrintMoney } from "./PrintMoney.jsx";
import { isAmountField } from "../../features/staff-operations/amount-fields.js";
import {
  asText,
  staffText,
  staffChild,
  staffAttributes,
  StaffSelect,
  staffList,
} from "./viewProps.jsx";

import { todayInputValue, registrationProjectNames } from "./Registration.jsx";
import { state } from "./state.js";
import { formatMoney, moneyValue, shortDate } from "./Dashboard.jsx";
import { expenseRecords, expenseData } from "./Reports.jsx";
import { partnerRecords } from "./Partners.jsx";
import { StaffLayout } from "./Layout.jsx";

function daybookMoney(amount) {
  return <PrintMoney amount={amount} screenValue={formatMoney(amount)} />;
}

const daybookPrefix = "DAYBOOK_ENTRY:";

const daybookViews = [
  ["today-entry", "Today Entry"],
  ["cash-ledger", "Cash Ledger"],
  ["bank-ledger", "Bank Ledger"],
  ["both-ledger", "Both Ledger"],
  ["cheque-ledger", "Cheque Ledger"],
  ["office-expenses", "Office Expenses Ledger"],
  ["registry-calculator", "Registry Amount Calculator"],
  ["lekh-patr", "Lekh-Patr"],
  ["partner-advance", "Partner Advanced"],
];

function specialField(label, name, value = "", options = {}) {
  const full = options.full ? " full" : "",
    type = options.type || "text",
    required = options.required ? " required" : "";
  if (type === "textarea")
    return (
      <label className={"plot-field" + staffText(full)}>
        <span>{asText(label)}</span>
        <textarea
          name={asText(name)}
          {...staffAttributes(required)}
          placeholder={asText(options.placeholder || "")}
          defaultValue={asText(value)}
        />
      </label>
    );
  return (
    <label className={"plot-field" + staffText(full)}>
      <span>{asText(label)}</span>
      <input
        name={asText(name)}
        type={asText(type)}
        step={type === "number" && isAmountField(name) ? "0.01" : undefined}
        defaultValue={asText(value)}
        {...staffAttributes(required)}
        placeholder={asText(options.placeholder || "")}
      />
    </label>
  );
}

function specialSelect(label, name, values, selected = "", options = {}) {
  return (
    <label className={"plot-field" + staffText(options.full ? " full" : "")}>
      <span>{asText(label)}</span>
      <StaffSelect name={asText(name)}>
        {staffChild(
          staffList(
            values.map((value) => (
              <option
                value={asText(value)}
                {...staffAttributes(value === selected ? "selected" : "")}
              >
                {asText(value)}
              </option>
            )),
          ),
        )}
      </StaffSelect>
    </label>
  );
}

// Saved as "Payment" and "Receipt"; shown to staff as Dr and Cr.
const entryTypeLabels = { Payment: "Debit (Dr) · money paid", Receipt: "Credit (Cr) · money received" };

// Money that normally goes out, so a new entry starts as a debit. Credit can still be chosen.
const paidCategories = new Set([
  "Office Expenses Ledger",
  "Employee Salary",
  "Kisan Payment",
  "Partner Advanced",
  "Vehicle Payment",
  "Driver Payment",
]);

// With nothing selected, Dr or Cr has to be chosen before the entry can be saved.
function EntryTypeField({ selected = "" }) {
  return (
    <label className="plot-field">
      <span>Debit / Credit (Dr / Cr)</span>
      <select name="entryType" defaultValue={selected} required>
        {!selected && <option value="" disabled>Select Dr or Cr</option>}
        {Object.entries(entryTypeLabels).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}

function daybookData(record) {
  const fallback = {
    date: todayInputValue(),
    party: record?.contact || "",
    amount: String(record?.amount || "").replace(/[^\d.]/g, ""),
    mode: record?.status || "Cash",
    entryType: "Receipt",
    reference: record?.reference || "",
    category: "Today Entry",
    description: "",
  };
  if (String(record?.notes || "").startsWith(daybookPrefix)) {
    try {
      return {
        ...fallback,
        ...JSON.parse(record.notes.slice(daybookPrefix.length)),
      };
    } catch (_) {}
  }
  return fallback;
}

function daybookRecords() {
  return state.records.filter((record) => record.module === "daybook");
}

function daybookTabs() {
  return (
    <nav className="plot-tabs" aria-label="Daybook actions">
      {staffChild(
        staffList(
          daybookViews.map(([view, label]) => (
            <button
              className={
                "plot-tab " +
                staffText(state.daybookView === view ? "active" : "")
              }
              data-action="daybook-view"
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

function DaybookForm() {
  const selected = state.records.find(
      (record) => record.id === state.selectedId && record.module === "daybook",
    ),
    data = daybookData(selected);
  const selectedView =
    daybookViews.find(([view]) => view === state.daybookView)?.[1] ||
    "Today Entry";
  const category =
    state.daybookView === "today-entry"
      ? state.daybookEntryCategory || data.category
      : selectedView;
  return (
    <section className="plot-form-layout">
      <form id="daybookForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <input type="hidden" name="category" defaultValue={asText(category)} />
        <div className="plot-form-head">
          <div>
            <h2>
              {staffChild(selected ? "Edit" : "Add")} {asText(selectedView)}
            </h2>
            <p>
              Record each receipt, payment, cheque, expense, or calculation
              entry with its payment mode.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              specialField("Entry date", "date", data.date, {
                type: "date",
                required: true,
              }),
            )}
            {staffChild(
              specialField("Received from / paid to", "party", data.party, {
                required: true,
                placeholder: "Name or party",
              }),
            )}
            {staffChild(
              specialField("Amount", "amount", data.amount, {
                type: "number",
                required: true,
                placeholder: "0",
              }),
            )}
            {staffChild(
              specialSelect(
                "Payment mode",
                "mode",
                ["Cash", "Bank", "Cheque", "UPI"],
                data.mode,
              ),
            )}
            {staffChild(
              <EntryTypeField
                selected={
                  selected
                    ? data.entryType
                    : state.daybookEntryType || (paidCategories.has(category) ? "Payment" : "")
                }
              />,
            )}
            {staffChild(
              specialField(
                "Receipt, cheque, or bank reference",
                "reference",
                data.reference,
                { placeholder: "Reference number" },
              ),
            )}
            {staffChild(
              state.daybookView === "today-entry"
                ? specialSelect(
                    "Ledger section",
                    "categoryDisplay",
                    [...new Set([...daybookViews.map(([, label]) => label), category])],
                    category,
                  )
                : "",
            )}
            {staffChild(
              specialField("Description", "description", data.description, {
                type: "textarea",
                full: true,
                placeholder: "Add entry details",
              }),
            )}
          </div>
        </div>
        <div className="plot-form-actions">
          <button
            className="btn btn-outline"
            type="button"
            data-action="daybook-reset"
          >
            Reset
          </button>
          <button className="btn btn-gold" type="submit">
            {staffChild(selected ? "Update entry" : "Save entry")}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Daybook sections</h3>
        <p>
          Use the tabs to review Cash, Bank, Both, Cheque, Office Expenses,
          Registry Amount Calculator, Lekh-Patr, and Partner Advance records.
        </p>
        <ul>
          <li>Choose the exact payment mode for each entry.</li>
          <li>Choose Debit (Dr) for money paid and Credit (Cr) for money received. Expense entries start as Debit.</li>
          <li>Saved entries appear in their matching ledger.</li>
        </ul>
      </aside>
    </section>
  );
}

function DaybookLedger() {
  const labels = Object.fromEntries(daybookViews);
  const view = state.daybookView,
    label = labels[view] || "Daybook";
  let records = daybookRecords();
  if (view === "cash-ledger")
    records = records.filter((record) => daybookData(record).mode === "Cash");
  if (view === "bank-ledger")
    records = records.filter((record) => daybookData(record).mode === "Bank");
  if (view === "both-ledger")
    records = records.filter((record) =>
      ["Cash", "Bank"].includes(daybookData(record).mode),
    );
  if (view === "cheque-ledger")
    records = records.filter((record) => daybookData(record).mode === "Cheque");
  if (
    [
      "office-expenses",
      "registry-calculator",
      "lekh-patr",
      "partner-advance",
    ].includes(view)
  )
    records = records.filter(
      (record) => daybookData(record).category === label,
    );
  const rows = staffList(
    records
      .sort(
        (a, b) => new Date(daybookData(b).date) - new Date(daybookData(a).date),
      )
      .map((record, index) => {
        const data = daybookData(record);
        return (
          <tr>
            <td className="muted">{staffChild(index + 1)}</td>
            <td>{asText(showDate(data.date))}</td>
            <td>
              <strong>{asText(data.party)}</strong>
            </td>
            <td>{asText(data.mode)}</td>
            <td>{asText(data.entryType)}</td>
            <td>{daybookMoney(moneyValue(data.amount))}</td>
            <td>{asText(data.reference || "—")}</td>
            <td>
              <button
                className="btn btn-soft btn-small"
                data-action="daybook-edit"
                data-id={asText(record.id)}
              >
                Edit
              </button>
            </td>
          </tr>
        );
      }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{asText(label)}</h2>
          <div className="hint">
            {staffChild(records.length)}
            {" saved entr"}
            {staffChild(records.length === 1 ? "y" : "ies")}
            {" in this section."}
          </div>
        </div>
        <button
          className="btn btn-gold btn-small"
          data-action="daybook-view"
          data-view="today-entry"
        >
          New entry
        </button>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Date</th>
                <th>Party</th>
                <th>Mode</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Reference</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="8" className="empty">
                      {"No entries saved in "}
                      {asText(label)}.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

function lekhPatrRecords() {
  const filter = state.lekhPatrFilter;
  return daybookRecords().filter((record) => {
    const data = daybookData(record);
    if (data.category !== "Lekh-Patr") return false;
    const haystack = [
      data.plotNumber,
      data.customerName,
      data.khasraNumber,
      data.addedBy,
      data.description,
    ]
      .join(" ")
      .toLowerCase();
    const query = filter.query.toLowerCase();
    const byType =
      filter.searchType === "All" ||
      (filter.searchType === "Plot Number" &&
        String(data.plotNumber || "")
          .toLowerCase()
          .includes(query)) ||
      (filter.searchType === "Customer Name" &&
        String(data.customerName || "")
          .toLowerCase()
          .includes(query)) ||
      (filter.searchType === "Khasra Number" &&
        String(data.khasraNumber || "")
          .toLowerCase()
          .includes(query));
    return (
      byType &&
      (!query || haystack.includes(query)) &&
      (!filter.from || data.date >= filter.from) &&
      (!filter.to || data.date <= filter.to)
    );
  });
}

function LekhPatrForm() {
  const selected = state.records.find(
      (record) => record.id === state.selectedId && record.module === "daybook",
    ),
    data = daybookData(selected);
  return (
    <section className="plot-form-layout">
      <form id="lekhPatrForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="plot-form-head">
          <div>
            <h2>{staffChild(selected ? "Edit Lekh-Patr" : "Add Lekh-Patr")}</h2>
            <p>
              Enter the plot, customer, and Khasra details for this Lekh-Patr
              record.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              specialField("Plot number", "plotNumber", data.plotNumber, {
                required: true,
              }),
            )}
            {staffChild(
              specialField(
                "Customer name",
                "customerName",
                data.customerName || data.party,
                { required: true },
              ),
            )}
            {staffChild(
              specialField(
                "Khasra number",
                "khasraNumber",
                data.khasraNumber || data.reference,
                { required: true },
              ),
            )}
            {staffChild(
              specialField(
                "Added by",
                "addedBy",
                data.addedBy || state.user?.name || "",
                { required: true },
              ),
            )}
            {staffChild(
              specialField("Date", "date", data.date || todayInputValue(), {
                type: "date",
                required: true,
              }),
            )}
            {staffChild(
              specialField("Details", "description", data.description, {
                type: "textarea",
                full: true,
                placeholder: "Optional notes",
              }),
            )}
          </div>
        </div>
        <div className="plot-form-actions">
          <button
            className="btn btn-outline"
            type="button"
            data-action="lekh-cancel"
          >
            Cancel
          </button>
          <button className="btn btn-gold" type="submit">
            {staffChild(selected ? "Update Lekh-Patr" : "Save Lekh-Patr")}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Lekh-Patr record</h3>
        <p>
          Each record can be searched by plot, customer, or Khasra number and
          then printed or downloaded from the list.
        </p>
      </aside>
    </section>
  );
}

function LekhPatr() {
  if (state.lekhPatrAdd) return <LekhPatrForm />;
  const filter = state.lekhPatrFilter,
    records = lekhPatrRecords();
  const rows = staffList(
    records.map((record, index) => {
      const data = daybookData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(data.plotNumber || "—")}</strong>
          </td>
          <td>{asText(data.customerName || data.party || "—")}</td>
          <td>{asText(data.khasraNumber || data.reference || "—")}</td>
          <td>{asText(data.addedBy || "—")}</td>
          <td>{asText(showDate(data.date) || "—")}</td>
          <td>
            <button
              className="btn btn-soft btn-small"
              data-action="lekh-edit"
              data-id={asText(record.id)}
            >
              Edit
            </button>
          </td>
          <td>
            <button
              className="btn btn-danger btn-small"
              data-action="lekh-delete"
              data-id={asText(record.id)}
            >
              Delete
            </button>
          </td>
          <td>
            <button
              className="btn btn-outline btn-small"
              data-action="lekh-print"
              data-id={asText(record.id)}
            >
              Print
            </button>
          </td>
          <td>
            <button
              className="btn btn-soft btn-small"
              data-action="lekh-download"
              data-id={asText(record.id)}
            >
              Download
            </button>
          </td>
          <td>
            <button
              className="btn btn-outline btn-small"
              data-action="lekh-details"
              data-id={asText(record.id)}
            >
              Details
            </button>
          </td>
        </tr>
      );
    }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>View Lekh-Patr</h2>
          <div className="hint">Search and manage plot agreement records.</div>
        </div>
      </div>
      <form id="lekhPatrSearchForm" className="panel-body">
        <div className="plot-fields">
          {staffChild(
            specialSelect(
              "Select search type",
              "searchType",
              ["All", "Plot Number", "Customer Name", "Khasra Number"],
              filter.searchType,
            ),
          )}
          {staffChild(
            specialField("Enter search", "query", filter.query, {
              placeholder: "Enter search",
            }),
          )}
          {staffChild(
            specialField("From", "from", filter.from, { type: "date" }),
          )}
          {staffChild(specialField("To", "to", filter.to, { type: "date" }))}
        </div>
        <div className="action-row mt-[16px]!">
          <button className="btn btn-soft" type="submit">
            Search
          </button>
          <button className="btn btn-gold" type="button" data-action="lekh-new">
            Add New
          </button>
        </div>
      </form>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Plot Number</th>
                <th>Customer Name</th>
                <th>Khasra Number</th>
                <th>Added By</th>
                <th>Date</th>
                <th>Edit</th>
                <th>Delete</th>
                <th>Print</th>
                <th>Download</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="11" className="empty">
                      No records found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

function filteredDaybookRecords(predicate = () => true) {
  const filter = state.daybookFilter;
  return daybookRecords().filter((record) => {
    const data = daybookData(record),
      text = [
        data.party,
        data.reference,
        data.description,
        data.category,
        data.mode,
      ]
        .join(" ")
        .toLowerCase();
    return (
      predicate(data, record) &&
      (!filter.query || text.includes(filter.query.toLowerCase())) &&
      (filter.partner === "All" || data.party === filter.partner) &&
      (filter.project === "All" || data.project === filter.project) &&
      (!filter.from || data.date >= filter.from) &&
      (!filter.to || data.date <= filter.to)
    );
  });
}

function financeFilterBar(options = {}) {
  const filter = state.daybookFilter;
  const query = options.query
    ? specialField(options.query, "query", filter.query, {
        placeholder: "Enter search",
      })
    : "";
  const projects = [
    ...new Set([
      ...registrationProjectNames(),
      ...expenseRecords()
        .map((record) => expenseData(record).project)
        .filter(Boolean),
    ]),
  ];
  const project = options.project
    ? specialSelect("Project", "project", ["All", ...projects], filter.project)
    : "";
  const partner = options.partner
    ? specialSelect(
        "Partner",
        "partner",
        ["All", ...partnerRecords().map((record) => record.title)],
        filter.partner,
      )
    : "";
  const searchType = options.cheque
    ? specialSelect(
        "Select Search Type",
        "searchType",
        [
          "All",
          "Project",
          "Cheque Status",
          "Which Account",
          "Payment Category",
          "Cheque Number",
          "Bank Name",
          "Branch Name",
        ],
        filter.searchType,
      )
    : "";
  return (
    <form id="daybookFilterForm" className="panel-body">
      <div className="plot-fields">
        {staffChild(searchType)}
        {staffChild(query)}
        {staffChild(partner)}
        {staffChild(project)}
        {staffChild(
          specialField("From", "from", filter.from, { type: "date" }),
        )}
        {staffChild(specialField("To", "to", filter.to, { type: "date" }))}
      </div>
      <div className="action-row mt-[16px]!">
        <button className="btn btn-gold" type="submit">
          Search
        </button>
        <button
          className="btn btn-outline"
          type="button"
          data-action="daybook-filter-reset"
        >
          Reset
        </button>
        <button
          className="btn btn-soft"
          type="button"
          data-action="daybook-filter-all"
        >
          All
        </button>
      </div>
    </form>
  );
}

function ledgerEntryData(record) {
  if (record.module === "expenses") {
    const expense = expenseData(record);
    return {
      date: expense.date,
      party: expense.employee,
      amount: expense.amount,
      mode: expense.paymentMode,
      entryType: expense.entryType,
      category: expense.category,
      project: expense.project,
      reference: expense.reference,
      description:
        expense.notes ||
        `${expense.category} · ${expense.employee || expense.project || "Expense"}`,
    };
  }
  return daybookData(record);
}

function financeRows(records) {
  let balance = 0,
    creditTotal = 0,
    debitTotal = 0;
  const rows = [...records]
    .sort((a, b) =>
      String(ledgerEntryData(a).date).localeCompare(
        String(ledgerEntryData(b).date),
      ),
    )
    .map((record, index) => {
      const data = ledgerEntryData(record),
        amount = moneyValue(data.amount),
        previous = balance,
        credit = data.entryType === "Receipt" ? amount : 0,
        debit = data.entryType === "Payment" ? amount : 0;
      balance += credit - debit;
      creditTotal += credit;
      debitTotal += debit;
      return {
        html: (
          <tr>
            <td className="muted">{staffChild(index + 1)}</td>
            <td>{daybookMoney(previous)}</td>
            <td>{daybookMoney(credit)}</td>
            <td>{daybookMoney(debit)}</td>
            <td>{daybookMoney(balance)}</td>
            <td>
              {asText(data.description || `${data.category} (${data.party})`)}
            </td>
            <td>{asText(showDate(data.date) || "—")}</td>
            <td>{asText(data.mode || "—")}</td>
          </tr>
        ),
        credit,
        debit,
        balance,
      };
    });
  return {
    rows: staffList(rows.map((row) => row.html)),
    creditTotal,
    debitTotal,
    balance,
  };
}

const financeLedgerModes = {
  "cash-ledger": ["Cash"],
  "bank-ledger": ["Bank"],
  "both-ledger": ["Cash", "Bank", "UPI"],
};

function LedgerSummary() {
  const [selected, setSelected] = useState("all");
  const entries = daybookRecords().map(daybookData);
  const expenses = expenseRecords().map(expenseData);
  const ledgerEntries = {
    ...Object.fromEntries(
      Object.entries(financeLedgerModes).map(([view, modes]) => [
        view,
        entries.filter((entry) => modes.includes(entry.mode)),
      ]),
    ),
    "cheque-ledger": entries.filter((entry) => entry.mode === "Cheque"),
    "office-expenses": entries.filter((entry) => entry.category === "Office Expenses Ledger"),
    "partner-advance": entries.filter((entry) => entry.category === "Partner Advanced"),
  };
  ledgerEntries["both-ledger"].push(
    ...expenses.filter((entry) => financeLedgerModes["both-ledger"].includes(entry.paymentMode)),
  );
  ledgerEntries["office-expenses"].push(
    ...expenses.filter((entry) => entry.category === "Office expense"),
  );
  const ledgers = daybookViews.filter(([view]) => Object.hasOwn(ledgerEntries, view));
  const visibleLedgers = selected === "all" ? ledgers : ledgers.filter(([view]) => view === selected);

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Ledger Summary</h2>
          <div className="hint">All-time receipts by ledger. Some ledgers include the same entries.</div>
        </div>
        <label className="plot-field">
          <span>Select ledger</span>
          <select value={selected} onChange={(event) => setSelected(event.target.value)}>
            <option value="all">All Ledgers</option>
            {ledgers.map(([view, label]) => (
              <option key={view} value={view}>{label}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="panel-body">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th scope="col">Ledger</th><th scope="col">Received Amount</th></tr>
            </thead>
            <tbody>
              {visibleLedgers.map(([view, label]) => {
                const total = ledgerEntries[view].reduce(
                  (sum, entry) => sum + (entry.entryType === "Receipt" ? moneyValue(entry.amount) : 0),
                  0,
                );
                return (
                  <tr key={view}><td>{label}</td><td>{daybookMoney(total)}</td></tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function FinanceLedger({ view }) {
  const daybook = filteredDaybookRecords((data) =>
    financeLedgerModes[view].includes(data.mode),
  );
  const expenses =
    view === "both-ledger"
      ? expenseRecords().filter((record) => {
          const data = expenseData(record),
            filter = state.daybookFilter,
            text = [
              data.employee,
              data.project,
              data.reference,
              data.notes,
              data.category,
            ]
              .join(" ")
              .toLowerCase();
          return (
            financeLedgerModes[view].includes(data.paymentMode) &&
            (!filter.query || text.includes(filter.query.toLowerCase())) &&
            (!filter.from || data.date >= filter.from) &&
            (!filter.to || data.date <= filter.to)
          );
        })
      : [];
  const records = [...daybook, ...expenses],
    result = financeRows(records),
    isBoth = view === "both-ledger";
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{staffChild(daybookViews.find(([id]) => id === view)?.[1])}</h2>
          <div className="hint">
            Payment history by selected dates and payment mode.
            {staffChild(
              isBoth
                ? " Expenses are included as debit (Dr) entries, and money received back as credit (Cr)."
                : "",
            )}
          </div>
        </div>
        {staffChild(
          isBoth ? (
            <div className="action-row">
              <button className="btn btn-soft btn-small" data-action="download">
                Daybook Excel
              </button>
              <button
                className="btn btn-danger btn-small"
                data-action="daybook-print"
              >
                Daybook PDF
              </button>
            </div>
          ) : (
            ""
          ),
        )}
      </div>
      {staffChild(financeFilterBar())}
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Previous Balance</th>
                <th>Credit Amount</th>
                <th>Debit Amount</th>
                <th>Current Balance</th>
                <th>Description</th>
                <th>Receive</th>
                <th>Mode</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                result.rows || (
                  <tr>
                    <td colSpan="8" className="empty">
                      No records found.
                    </td>
                  </tr>
                ),
              )}
              {staffChild(
                isBoth && result.rows ? (
                  <tr className="bg-[#FFF3C3]!" data-total="">
                    <td colSpan="2">
                      <strong>Grand Total</strong>
                    </td>
                    <td>
                      <strong>
                        {daybookMoney(result.creditTotal)}
                      </strong>
                    </td>
                    <td>
                      <strong>
                        {daybookMoney(result.debitTotal)}
                      </strong>
                    </td>
                    <td>
                      <strong>{daybookMoney(result.balance)}</strong>
                    </td>
                    <td colSpan="3" />
                  </tr>
                ) : (
                  ""
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

function TodayEntry() {
  const buttons = [
    ["Office Pay", "Office Expenses Ledger"],
    ["Employee Salary", "Employee Salary"],
    ["Kisan Pay", "Kisan Payment"],
    ["Partner Comm.", "Partner Advanced"],
    ["Vehicle Pay", "Vehicle Payment"],
    ["Driver Pay", "Driver Payment"],
  ];
  const result = financeRows(
    filteredDaybookRecords((data) => data.date === todayInputValue()),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Today Entry</h2>
          <div className="hint">
            Daily company payment and receipt activity.
          </div>
        </div>
      </div>
      <div className="panel-body">
        <div className="action-row justify-center!">
          {staffChild(
            staffList(
              buttons.map(([label, category]) => (
                <button
                  className="btn btn-soft"
                  data-action="daybook-new-entry"
                  data-category={asText(category)}
                >
                  {asText(label)}
                </button>
              )),
            ),
          )}
        </div>
        <p className="m-0! mt-[20px]! text-center! text-(--danger)! font-bold!">
          PARTICULAR COMPANY [ Jgyasa Enterprises ]
        </p>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Previous Balance</th>
                <th>Credit Amount</th>
                <th>Debit Amount</th>
                <th>Current Balance</th>
                <th>Description</th>
                <th>Receive</th>
                <th>Mode</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                result.rows || (
                  <tr>
                    <td colSpan="8" className="empty">
                      No records found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

function ChequeLedger() {
  const records = filteredDaybookRecords((data) => data.mode === "Cheque");
  const rows = staffList(
    records.map((record, index) => {
      const data = daybookData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>{asText(data.category || "Plot Payment")}</td>
          <td>{daybookMoney(moneyValue(data.amount))}</td>
          <td>{asText(data.chequeNumber || data.reference || "—")}</td>
          <td>{asText(data.bankName || "—")}</td>
          <td>{asText(data.branchName || "—")}</td>
          <td>{asText(showDate(data.chequeDate || data.date) || "—")}</td>
          <td>{asText(data.description || "—")}</td>
          <td>{asText(data.party || "—")}</td>
          <td>{asText(data.addedBy || state.user?.name || "—")}</td>
          <td>{staffChild(shortDate(record.updatedAt))}</td>
          <td>{asText(data.chequeStatus || "Pending")}</td>
        </tr>
      );
    }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Cheque Ledger</h2>
          <div className="hint">
            Search cheque payments by project, account, category, bank, branch,
            or status.
          </div>
        </div>
        <button
          className="btn btn-gold btn-small"
          data-action="daybook-new-entry"
          data-category="Cheque Ledger"
        >
          Add cheque
        </button>
      </div>
      {staffChild(financeFilterBar({ cheque: true, query: "Enter Search" }))}
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Payment Category</th>
                <th>Cheque Amount</th>
                <th>Cheque Number</th>
                <th>Bank Name</th>
                <th>Branch Name</th>
                <th>Cheque Date</th>
                <th>Remark</th>
                <th>Account</th>
                <th>Added By</th>
                <th>Updated By</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="12" className="empty">
                      No records found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

function OfficeExpenses() {
  const daybook = filteredDaybookRecords(
    (data) => data.category === "Office Expenses Ledger",
  );
  const officeExpenses = expenseRecords().filter(
    (record) => expenseData(record).category === "Office expense",
  );
  const records = [...daybook, ...officeExpenses];
  const rows = staffList(
    records.map((record, index) => {
      const data = ledgerEntryData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(data.description || "Office expense")}</strong>
          </td>
          <td>{asText(data.project || "—")}</td>
          <td>{asText(data.party || "—")}</td>
          <td>{daybookMoney(data.entryType === "Receipt" ? 0 : moneyValue(data.amount))}</td>
          <td>{daybookMoney(data.entryType === "Receipt" ? moneyValue(data.amount) : 0)}</td>
          <td>{asText(data.description || "—")}</td>
          <td>{asText(showDate(data.date) || "—")}</td>
          <td>{asText(data.mode || "—")}</td>
          <td>{asText(data.reference || "—")}</td>
        </tr>
      );
    }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Office Expenses Ledger</h2>
          <div className="hint">
            Office expenses saved in Expenses and legacy Daybook entries are
            shown here.
          </div>
        </div>
        <div className="action-row">
          <button
            className="btn btn-gold btn-small"
            data-action="switch"
            data-module="expenses"
          >
            Add office expense
          </button>
          <button className="btn btn-soft btn-small" data-action="download">
            Daybook Excel
          </button>
          <button
            className="btn btn-danger btn-small"
            data-action="daybook-print"
          >
            Daybook PDF
          </button>
        </div>
      </div>
      {staffChild(
        financeFilterBar({ query: "Office Expenses", project: true }),
      )}
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Office Expenses</th>
                <th>Project</th>
                <th>Payment To</th>
                <th>Debit Amount</th>
                <th>Credit Amount</th>
                <th>Description</th>
                <th>Receive</th>
                <th>Mode</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="10" className="empty">
                      No office-expense entries found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

function PartnerAdvanced() {
  const records = filteredDaybookRecords(
    (data) => data.category === "Partner Advanced",
  );
  const rows = staffList(
    records.map((record, index) => {
      const data = daybookData(record),
        amount = moneyValue(data.amount);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            {daybookMoney(data.entryType === "Receipt" ? amount : 0)}
          </td>
          <td>
            {daybookMoney(data.entryType === "Payment" ? amount : 0)}
          </td>
          <td>{asText(data.description || data.party || "—")}</td>
          <td>{asText(showDate(data.date) || "—")}</td>
        </tr>
      );
    }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Partner Advanced Ledger</h2>
          <div className="hint">
            Credit and debit entries for the selected partner.
          </div>
        </div>
        <div className="action-row">
          <button className="btn btn-soft btn-small" data-action="download">
            Excel
          </button>
          <button
            className="btn btn-outline btn-small"
            data-action="daybook-print"
          >
            PDF
          </button>
        </div>
      </div>
      {staffChild(financeFilterBar({ partner: true }))}
      <div className="panel-body">
        <div className="action-row">
          <button
            className="btn btn-gold"
            data-action="daybook-new-entry"
            data-category="Partner Advanced"
          >
            Add
          </button>
          <button
            className="btn btn-danger"
            data-action="daybook-new-entry"
            data-category="Partner Advanced"
            data-entry-type="Receipt"
          >
            Received
          </button>
        </div>
        <div className="plot-table-wrap mt-[16px]!">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Credit Amount</th>
                <th>Debit Amount</th>
                <th>Description</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="5" className="empty">
                      No records found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

function RegistryCalculator() {
  return (
    <section className="plot-form-layout plot-calculator-layout">
      <form id="registryCalculatorForm" className="plot-form">
        <div className="plot-form-head">
          <div>
            <h2>Registry Amount Calculator</h2>
            <p>
              Calculate the registry total using the plot and government-value
              inputs.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(specialField("Name", "name", "", { required: true }))}
            {staffChild(
              specialField("Plot number", "plotNumber", "", { required: true }),
            )}
            {staffChild(
              specialField("Plot area", "plotArea", "", {
                type: "number",
                required: true,
              }),
            )}
            {staffChild(
              specialField("Sell price", "sellPrice", "", {
                type: "number",
                required: true,
              }),
            )}
            {staffChild(
              specialSelect(
                "Plot type",
                "plotType",
                ["Select", "Residential", "Commercial"],
                "Select",
              ),
            )}
            {staffChild(
              specialField("Government value", "governmentValue", "", {
                type: "number",
                required: true,
              }),
            )}
            {staffChild(
              specialSelect(
                "Gender",
                "gender",
                ["Select", "Male", "Female", "Other"],
                "Select",
              ),
            )}
            {staffChild(
              specialField("Online fee", "onlineFee", "", { type: "number" }),
            )}
            {staffChild(
              specialField("Advocate fee", "advocateFee", "", {
                type: "number",
              }),
            )}
          </div>
        </div>
        <div className="plot-form-actions">
          <button className="btn btn-outline" type="reset">
            Reset
          </button>
          <button className="btn btn-gold" type="submit">
            Generate
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Calculated total</h3>
        <p id="registryCalculatorResult">
          Enter values and select Generate to calculate the registry amount.
        </p>
      </aside>
    </section>
  );
}

function DaybookManagement() {
  let content = "";
  if (state.daybookEntryAdd) content = <DaybookForm />;
  else if (state.daybookView === "today-entry") content = <TodayEntry />;
  else if (
    ["cash-ledger", "bank-ledger", "both-ledger"].includes(state.daybookView)
  )
    content = <FinanceLedger view={state.daybookView} />;
  else if (state.daybookView === "cheque-ledger") content = <ChequeLedger />;
  else if (state.daybookView === "office-expenses")
    content = <OfficeExpenses />;
  else if (state.daybookView === "registry-calculator")
    content = <RegistryCalculator />;
  else if (state.daybookView === "partner-advance")
    content = <PartnerAdvanced />;
  else if (state.daybookView === "lekh-patr") content = <LekhPatr />;
  else content = <DaybookLedger />;
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">FINANCE MANAGEMENT</div>
          <h1>Daybook</h1>
          <p className="hint">
            Enter daily finance activity and open a focused ledger when you need
            to review it.
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-gold"
            data-action="daybook-view"
            data-view="today-entry"
          >
            Today Entry
          </button>
        </div>
      </section>
      {staffChild(daybookTabs())}
      {state.daybookView === "today-entry" && !state.daybookEntryAdd && <LedgerSummary />}
      {staffChild(content)}
    </StaffLayout>
  );
}

export {
  EntryTypeField,
  specialField,
  specialSelect,
  DaybookManagement,
  daybookPrefix,
  daybookData,
};
