import { PagedTable } from "./Paged.jsx";
import { NumberCard } from "./NumberCard.jsx";
import { Fragment } from "react";
import { showDate } from "./cellValue.jsx";
import { todayInputValue } from "./Registration.jsx";
import { state } from "./state.js";
import { moneyValue, formatMoney, insightCard } from "./Dashboard.jsx";
import { asText, staffChild, staffList } from "./viewProps.jsx";
import { StaffLayout } from "./Layout.jsx";
import { EntryTypeField, specialField, specialSelect } from "./Daybook.jsx";

const expensePrefix = "EXPENSE_ENTRY:";

function expenseData(record) {
  const fallback = {
    date: todayInputValue(),
    employee: record?.contact || "",
    category: record?.status || "Project expense",
    entryType: "Payment", // or "Receipt" for money received back
    project: record?.reference || "",
    workLocation: "",
    travelFrom: "",
    travelTo: "",
    vehicle: "Not applicable",
    hotel: "",
    amount: String(record?.amount || "").replace(/[^\d.]/g, ""),
    paymentMode: "Cash",
    reference: "",
    notes: "",
  };
  if (String(record?.notes || "").startsWith(expensePrefix)) {
    try {
      return {
        ...fallback,
        ...JSON.parse(record.notes.slice(expensePrefix.length)),
      };
    } catch (_) {}
  }
  return fallback;
}

// Money received back lowers the expense totals.
const isCredit = (data) => data.entryType === "Receipt";
const netExpense = (data) => (isCredit(data) ? -1 : 1) * moneyValue(data.amount);

function expenseRecords() {
  return state.records
    .filter((record) => record.module === "expenses")
    .sort(
      (a, b) => new Date(expenseData(b).date) - new Date(expenseData(a).date),
    );
}

function expenseTotals(records = expenseRecords()) {
  return records.reduce(
    (totals, record) => {
      const data = expenseData(record),
        amount = netExpense(data);
      totals.total += amount;
      if (data.category === "Project expense") totals.project += amount;
      else totals.other += amount;
      totals.byCategory[data.category] =
        (totals.byCategory[data.category] || 0) + amount;
      return totals;
    },
    { project: 0, other: 0, total: 0, byCategory: {} },
  );
}

function expenseCutout(totals) {
  const records = expenseRecords();
  const isProject = (record) => expenseData(record).category === "Project expense";
  return (
    <section className="expense-cutout" aria-label="Expense totals">
      <NumberCard variant="expense" className="project" label="Total project expenses" value={formatMoney(totals.project)}
        note="Expenses marked for a project" items={records.filter(isProject).map(expenseItem)} />
      <NumberCard variant="expense" label="All other expenses" value={formatMoney(totals.other)}
        note="Employee, travel, vehicle, hotel, office, and other costs"
        items={records.filter((record) => !isProject(record)).map(expenseItem)} />
    </section>
  );
}

function expenseItem(record) {
  const data = expenseData(record);
  return {
    record,
    title: data.employee || record.title,
    info: [data.category, data.project || data.workLocation],
    value: (isCredit(data) ? "Credit " : "") + formatMoney(moneyValue(data.amount)),
    status: data.paymentMode,
    date: showDate(data.date),
  };
}

function expenseRows(records, editable = false) {
  return staffList(
    records.map((record, index) => {
      const data = expenseData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>{asText(showDate(data.date))}</td>
          <td>
            <strong>{asText(data.employee || "—")}</strong>
          </td>
          <td>{asText(data.category)}</td>
          <td>{asText(data.project || data.workLocation || "—")}</td>
          <td>
            {asText(
              [data.travelFrom, data.travelTo].filter(Boolean).join(" → ") ||
                "—",
            )}
          </td>
          <td>{asText(data.vehicle || "—")}</td>
          <td>{asText(data.hotel || "—")}</td>
          <td>{isCredit(data) ? "—" : formatMoney(moneyValue(data.amount))}</td>
          <td>{isCredit(data) ? formatMoney(moneyValue(data.amount)) : "—"}</td>
          <td>{asText(data.paymentMode)}</td>
          {staffChild(
            editable ? (
              <td>
                <button
                  className="btn btn-soft btn-small"
                  data-action="expense-edit"
                  data-id={asText(record.id)}
                >
                  Edit
                </button>
              </td>
            ) : (
              ""
            ),
          )}
        </tr>
      );
    }),
  );
}

function Expenses() {
  const selected = state.records.find(
      (record) =>
        record.id === state.selectedId && record.module === "expenses",
    ),
    data = expenseData(selected),
    records = expenseRecords(),
    totals = expenseTotals(records);
  const rows = expenseRows(records, true);
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">{"ACCOUNT & ADMIN ONLY"}</div>
          <h1>Expenses</h1>
          <p className="hint">
            Capture employee, project, travel, vehicle, hotel, and other
            business costs in one record.
          </p>
        </div>
      </section>
      {staffChild(expenseCutout(totals))}
      {Object.keys(totals.byCategory).some((category) => category !== "Project expense") && (
        <section className="insight-grid expense-categories">
          {Object.entries(totals.byCategory)
            .filter(([category]) => category !== "Project expense")
            .sort((a, b) => b[1] - a[1])
            .map(([category, amount]) => (
              <Fragment key={category}>{insightCard(category, formatMoney(amount), "Expense total",
                records.filter((record) => expenseData(record).category === category).map(expenseItem))}</Fragment>
            ))}
        </section>
      )}
      <section className="plot-form-layout">
        <form id="expenseForm" className="plot-form">
          <input
            type="hidden"
            name="id"
            defaultValue={asText(selected?.id || "")}
          />
          <div className="plot-form-head">
            <div>
              <h2>{staffChild(selected ? "Edit expense" : "Add expense")}</h2>
              <p>
                Enter the person, work location, travel route, expense type, and
                payment details.
              </p>
            </div>
          </div>
          <div className="plot-form-body">
            <div className="plot-fields">
              {staffChild(
                specialField("Expense date", "date", data.date, {
                  type: "date",
                  required: true,
                }),
              )}
              {staffChild(
                specialField("Employee / paid to", "employee", data.employee, {
                  required: true,
                  placeholder: "Employee or vendor name",
                }),
              )}
              {staffChild(
                specialSelect(
                  "Expense category",
                  "category",
                  [
                    "Project expense",
                    "Employee travel",
                    "Vehicle / fuel",
                    "Hotel / stay",
                    "Food / daily allowance",
                    "Office expense",
                    "Other expense",
                  ],
                  data.category,
                ),
              )}
              {staffChild(
                specialField(
                  "Project / work location",
                  "project",
                  data.project,
                  { placeholder: "Project name or work location" },
                ),
              )}
              {staffChild(
                specialField("Travel from", "travelFrom", data.travelFrom, {
                  placeholder: "Starting location",
                }),
              )}
              {staffChild(
                specialField("Travel to", "travelTo", data.travelTo, {
                  placeholder: "Destination / work location",
                }),
              )}
              {staffChild(
                specialSelect(
                  "Vehicle / travel mode",
                  "vehicle",
                  [
                    "Not applicable",
                    "Car",
                    "Bike",
                    "Taxi / Cab",
                    "Bus",
                    "Train",
                    "Flight",
                    "Other",
                  ],
                  data.vehicle,
                ),
              )}
              {staffChild(
                specialField("Hotel / stay details", "hotel", data.hotel, {
                  placeholder: "Hotel name or stay detail",
                }),
              )}
              {staffChild(
                specialField("Amount", "amount", data.amount, {
                  type: "number",
                  required: true,
                  placeholder: "0",
                }),
              )}
              <EntryTypeField selected={data.entryType} />
              {staffChild(
                specialSelect(
                  "Payment mode",
                  "paymentMode",
                  ["Cash", "Bank", "Cheque", "UPI"],
                  data.paymentMode,
                ),
              )}
              {staffChild(
                specialField(
                  "Bill, receipt, or UTR no.",
                  "reference",
                  data.reference,
                  { placeholder: "Optional reference" },
                ),
              )}
              {staffChild(
                specialField("Expense details", "notes", data.notes, {
                  type: "textarea",
                  full: true,
                  placeholder: "Add work purpose or any other detail",
                }),
              )}
            </div>
          </div>
          <div className="plot-form-actions">
            <button
              className="btn btn-outline"
              type="button"
              data-action="expense-reset"
            >
              Reset
            </button>
            <button className="btn btn-gold" type="submit">
              {staffChild(selected ? "Update expense" : "Save expense")}
            </button>
          </div>
        </form>
        <aside className="plot-aside">
          <h3>Expense split</h3>
          <p>
            Project costs and all other expenses are kept separate for clear
            reporting.
          </p>
          <ul>
            <li>
              <strong>Project expense:</strong>
              {" costs directly linked to a site or project."}
            </li>
            <li>
              <strong>Other expenses:</strong>
              {" employee travel, fuel, hotel, food, office, and other costs."}
            </li>
            <li>
              <strong>Debit / Credit:</strong>
              {" an expense is saved as Debit (Dr). Choose Credit (Cr) only when money comes back."}
            </li>
            <li>Account and Admin users can add and review these records.</li>
          </ul>
        </aside>
      </section>
      <section className="panel mt-[20px]!">
        <div className="panel-head">
          <div>
            <h2>Saved expenses</h2>
            <div className="hint">
              {staffChild(records.length)}
              {" expense record"}
              {staffChild(records.length === 1 ? "" : "s")}
              {" saved."}
            </div>
          </div>
          {records.length > 0 && (
            <button type="button" className="btn btn-soft btn-small" data-action="download">
              Download Excel (CSV)
            </button>
          )}
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <PagedTable className="plot-table">
              <thead>
                <tr>
                  <th>S. No.</th>
                  <th>Date</th>
                  <th>{"Employee / paid to"}</th>
                  <th>Category</th>
                  <th>{"Project / location"}</th>
                  <th>From → to</th>
                  <th>Vehicle</th>
                  <th>{"Hotel / stay"}</th>
                  <th>Debit (Dr)</th>
                  <th>Credit (Cr)</th>
                  <th>Mode</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  rows || (
                    <tr>
                      <td colSpan="12" className="empty">
                        No expense records saved yet.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </PagedTable>
          </div>
        </div>
      </section>
    </StaffLayout>
  );
}

export {
  expenseItem,
  expenseRecords,
  expenseData,
  expenseTotals,
  expenseCutout,
  Expenses,
  expensePrefix,
};
