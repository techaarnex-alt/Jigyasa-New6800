import { PrintMoney } from "./PrintMoney.jsx";
import { printMoneyHtml } from "./printMoney.js";
import { todayInputValue } from "./Registration.jsx";
import { state, modules } from "./state.js";
import {
  moneyValue,
  formatMoney,
  insightCard,
  shortDate,
  totalAmount,
} from "./Dashboard.jsx";
import { asText, staffChild, staffList } from "./viewProps.jsx";
import { esc, showNotice } from "./session.js";
import { StaffLayout } from "./Layout.jsx";
import { specialField, specialSelect } from "./Daybook.jsx";
import { partnerRecords, partnerData } from "./Partners.jsx";
import {
  plotRecords,
  plotData,
  normalizePlotStatus,
  plotFinancials,
} from "./Plots.jsx";
import { incomeReportStyles } from "./printStyles.js";
import { isAccount } from "./navigation.js";
import { toolDirectory, reportSections } from "./Admin.jsx";

const expensePrefix = "EXPENSE_ENTRY:";

function expenseData(record) {
  const fallback = {
    date: todayInputValue(),
    employee: record?.contact || "",
    category: record?.status || "Project expense",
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
        amount = moneyValue(data.amount);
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
  return (
    <section className="expense-cutout" aria-label="Expense totals">
      <article className="expense-total project">
        <span className="label">Total project expenses</span>
        <strong className="amount">
          {staffChild(formatMoney(totals.project))}
        </strong>
        <span className="note">Expenses marked for a project</span>
      </article>
      <article className="expense-total">
        <span className="label">All other expenses</span>
        <strong className="amount">
          {staffChild(formatMoney(totals.other))}
        </strong>
        <span className="note">
          Employee, travel, vehicle, hotel, office, and other costs
        </span>
      </article>
    </section>
  );
}

function expenseRows(records, editable = false) {
  return staffList(
    records.map((record, index) => {
      const data = expenseData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>{asText(data.date)}</td>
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
          <td>{staffChild(formatMoney(moneyValue(data.amount)))}</td>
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
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <table className="plot-table">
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
                  <th>Amount</th>
                  <th>Mode</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  rows || (
                    <tr>
                      <td colSpan="11" className="empty">
                        No expense records saved yet.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </StaffLayout>
  );
}

function ExpenseReport() {
  const records = expenseRecords(),
    totals = expenseTotals(records),
    categories = [
      "Employee travel",
      "Vehicle / fuel",
      "Hotel / stay",
      "Office expense",
      "Food / daily allowance",
      "Other expense",
    ];
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">ACCOUNT REPORTING</div>
          <h1>Expense report</h1>
          <p className="hint">
            Project costs are shown separately from all other business expenses.
          </p>
        </div>
        <div className="action-row">
          <button className="btn btn-soft" data-action="download">
            Download CSV
          </button>
          <button
            className="btn btn-gold"
            data-action="switch"
            data-module="expenses"
          >
            Open Expenses
          </button>
        </div>
      </section>
      {staffChild(expenseCutout(totals))}
      <section className="insight-grid">
        {staffChild(
          categories
            .slice(0, 4)
            .map((category) =>
              insightCard(
                category,
                formatMoney(totals.byCategory[category] || 0),
                "Expense total",
              ),
            )
            .join(""),
        )}
      </section>
      <section className="panel mt-[20px]!">
        <div className="panel-head">
          <div>
            <h2>Expense details</h2>
            <div className="hint">
              {staffChild(records.length)}
              {" saved expense record"}
              {staffChild(records.length === 1 ? "" : "s")}
              {" · Total "}
              {staffChild(formatMoney(totals.total))}
            </div>
          </div>
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <table className="plot-table">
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
                  <th>Amount</th>
                  <th>Mode</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  expenseRows(records) || (
                    <tr>
                      <td colSpan="10" className="empty">
                        No expense records saved yet.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </StaffLayout>
  );
}

function projectBlockIncomeData() {
  const partners = new Map(
    partnerRecords().map((record) => [record.id, record]),
  );
  const groups = new Map();
  plotRecords().forEach((record) => {
    const data = plotData(record),
      status = normalizePlotStatus(data.status);
    if (!["Booked", "Sold"].includes(status)) return;
    const project = data.project || "Project not specified",
      block = data.block || "Block not specified";
    const key = `${project}\u0000${block}`;
    if (!groups.has(key))
      groups.set(key, {
        project,
        block,
        booked: 0,
        sold: 0,
        sale: 0,
        companyCost: 0,
        partnerCommission: 0,
        netIncome: 0,
        partnerWork: [],
      });
    const group = groups.get(key),
      financial = plotFinancials(data),
      partner = partners.get(data.partnerId);
    group[status.toLowerCase()] += 1;
    group.sale += financial.saleValue;
    group.companyCost += financial.companyValue;
    group.partnerCommission += financial.partnerCommission;
    group.netIncome += financial.netMargin;
    if (data.partnerId && data.commissionSource !== "sales")
      group.partnerWork.push({
        partner: partner
          ? partnerData(partner).name || partner.title
          : `Partner ${data.partnerId}`,
        plot: data.number || record.title || "—",
        buyer: data.buyerName || "—",
        status,
        sale: financial.saleValue,
        commission: financial.partnerCommission,
        date:
          data.bookingDate || shortDate(record.updatedAt || record.createdAt),
      });
  });
  const rows = [...groups.values()].sort(
    (a, b) =>
      a.project.localeCompare(b.project) || a.block.localeCompare(b.block),
  );
  const totals = rows.reduce(
    (sum, row) => ({
      booked: sum.booked + row.booked,
      sold: sum.sold + row.sold,
      sale: sum.sale + row.sale,
      companyCost: sum.companyCost + row.companyCost,
      partnerCommission: sum.partnerCommission + row.partnerCommission,
      netIncome: sum.netIncome + row.netIncome,
      partnerWork: sum.partnerWork + row.partnerWork.length,
    }),
    {
      booked: 0,
      sold: 0,
      sale: 0,
      companyCost: 0,
      partnerCommission: 0,
      netIncome: 0,
      partnerWork: 0,
    },
  );
  return { rows, totals };
}

function projectBlockIncomeSummaryRows(rows, printed = false) {
  return staffList(
    rows.map((row, index) => (
      <tr>
        <td>{staffChild(index + 1)}</td>
        <td>
          <strong>{asText(row.project)}</strong>
        </td>
        <td>{asText(row.block)}</td>
        <td>{staffChild(row.booked)}</td>
        <td>{staffChild(row.sold)}</td>
        <td>{printed ? <PrintMoney amount={row.sale} /> : formatMoney(row.sale)}</td>
        <td>{printed ? <PrintMoney amount={row.companyCost} /> : formatMoney(row.companyCost)}</td>
        <td>{printed ? <PrintMoney amount={row.partnerCommission} /> : formatMoney(row.partnerCommission)}</td>
        <td>
          <strong>{printed ? <PrintMoney amount={row.netIncome} /> : formatMoney(row.netIncome)}</strong>
        </td>
      </tr>
    )),
  );
}

function projectBlockPartnerWorkRows(rows, printed = false) {
  return staffList(
    rows.flatMap((row) =>
      row.partnerWork.map((work, index) => (
        <tr>
          <td>{staffChild(index + 1)}</td>
          <td>{asText(row.project)}</td>
          <td>{asText(row.block)}</td>
          <td>
            <strong>{asText(work.partner)}</strong>
          </td>
          <td>{asText(work.plot)}</td>
          <td>{asText(work.buyer)}</td>
          <td>{asText(work.status)}</td>
          <td>{printed ? <PrintMoney amount={work.sale} /> : formatMoney(work.sale)}</td>
          <td>{printed ? <PrintMoney amount={work.commission} /> : formatMoney(work.commission)}</td>
          <td>{asText(work.date || "—")}</td>
        </tr>
      )),
    ),
  );
}

function ProjectBlockIncomeReport() {
  const report = projectBlockIncomeData(),
    summaryRows = projectBlockIncomeSummaryRows(report.rows),
    workRows = projectBlockPartnerWorkRows(report.rows);
  const totals = report.totals;
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">BUSINESS REPORT</div>
          <h1>{"Project / Block Income & Partner Work"}</h1>
          <p className="hint">
            Booked and sold plot values are grouped by project and block. Net
            income is sale value less company cost and the linked partner
            commission.
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-gold"
            data-action="print-project-block-income"
          >
            Print report
          </button>
          <button className="btn btn-outline" data-action="report-home">
            All Reports
          </button>
        </div>
      </section>
      <section className="insight-grid">
        {staffChild(
          insightCard(
            "Project / block groups",
            report.rows.length,
            "With booked or sold plots",
          ),
        )}
        {staffChild(
          insightCard(
            "Gross sale value",
            formatMoney(totals.sale),
            "Booked and sold plots",
          ),
        )}
        {staffChild(
          insightCard(
            "Partner commission",
            formatMoney(totals.partnerCommission),
            `${totals.partnerWork} partner work item${totals.partnerWork === 1 ? "" : "s"}`,
          ),
        )}
        {staffChild(
          insightCard(
            "Net income",
            formatMoney(totals.netIncome),
            "After company cost and commission",
          ),
        )}
      </section>
      <section className="panel mt-[20px]!">
        <div className="panel-head">
          <div>
            <h2>Income summary by project and block</h2>
            <div className="hint">
              Income is calculated from the latest saved plot records.
            </div>
          </div>
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <table className="plot-table">
              <thead>
                <tr>
                  <th>S. No.</th>
                  <th>Project</th>
                  <th>Block</th>
                  <th>Booked</th>
                  <th>Sold</th>
                  <th>Gross sale</th>
                  <th>Company cost</th>
                  <th>Partner commission</th>
                  <th>Net income</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  summaryRows || (
                    <tr>
                      <td colSpan="9" className="empty">
                        No booked or sold plots are available for this report.
                      </td>
                    </tr>
                  ),
                )}
                {staffChild(
                  summaryRows ? (
                    <tr className="bg-[#FFF3C3]!">
                      <td colSpan="3">
                        <strong>Grand total</strong>
                      </td>
                      <td>
                        <strong>{staffChild(totals.booked)}</strong>
                      </td>
                      <td>
                        <strong>{staffChild(totals.sold)}</strong>
                      </td>
                      <td>
                        <strong>{staffChild(formatMoney(totals.sale))}</strong>
                      </td>
                      <td>
                        <strong>
                          {staffChild(formatMoney(totals.companyCost))}
                        </strong>
                      </td>
                      <td>
                        <strong>
                          {staffChild(formatMoney(totals.partnerCommission))}
                        </strong>
                      </td>
                      <td>
                        <strong>
                          {staffChild(formatMoney(totals.netIncome))}
                        </strong>
                      </td>
                    </tr>
                  ) : (
                    ""
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <section className="panel mt-[20px]!">
        <div className="panel-head">
          <div>
            <h2>Partner work in these projects and blocks</h2>
            <div className="hint">
              Only plots that have a partner assigned are listed here.
            </div>
          </div>
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <table className="plot-table">
              <thead>
                <tr>
                  <th>S. No.</th>
                  <th>Project</th>
                  <th>Block</th>
                  <th>Partner</th>
                  <th>Plot</th>
                  <th>Buyer</th>
                  <th>Status</th>
                  <th>Sale value</th>
                  <th>Commission</th>
                  <th>Booking date</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  workRows || (
                    <tr>
                      <td colSpan="10" className="empty">
                        No partner-linked booked or sold plots are available.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </StaffLayout>
  );
}

async function printProjectBlockIncomeReport() {
  const report = projectBlockIncomeData(),
    totals = report.totals,
    summaryRows = projectBlockIncomeSummaryRows(report.rows, true),
    workRows = projectBlockPartnerWorkRows(report.rows, true);
  const popup = window.open("", "_blank", "width=1200,height=800");
  if (!popup) {
    showNotice(
      "Your browser blocked the print window. Please allow pop-ups and try again.",
      "error",
    );
    return;
  }
  let printMarkup;
  try {
    ({ renderToStaticMarkup: printMarkup } =
      await import("react-dom/server.browser"));
  } catch (error) {
    popup.close();
    throw error;
  }
  const generatedOn = new Date().toLocaleString("en-IN");
  popup.document.open();
  popup.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Project & Block Income Report</title><style>${incomeReportStyles}</style></head><body><h1>Project / Block Income & Partner Work</h1><p>Booked and sold plot values, costs, partner commissions, and net income.</p><div class="meta">Generated ${esc(generatedOn)} · Prepared by ${esc(state.user?.name || "Jigyasa Infratech")}</div><h2>Income summary by project and block</h2><table><thead><tr><th>S. No.</th><th>Project</th><th>Block</th><th>Booked</th><th>Sold</th><th>Gross sale</th><th>Company cost</th><th>Partner commission</th><th>Net income</th></tr></thead><tbody>${summaryRows ? printMarkup(summaryRows) : '<tr><td colspan="9">No booked or sold plots are available for this report.</td></tr>'}</tbody>${summaryRows ? `<tfoot><tr><td colspan="3">Grand total</td><td>${totals.booked}</td><td>${totals.sold}</td><td>${printMoneyHtml(totals.sale)}</td><td>${printMoneyHtml(totals.companyCost)}</td><td>${printMoneyHtml(totals.partnerCommission)}</td><td>${printMoneyHtml(totals.netIncome)}</td></tr></tfoot>` : ""}</table><h2>Partner work</h2><table><thead><tr><th>S. No.</th><th>Project</th><th>Block</th><th>Partner</th><th>Plot</th><th>Buyer</th><th>Status</th><th>Sale value</th><th>Commission</th><th>Booking date</th></tr></thead><tbody>${workRows ? printMarkup(workRows) : '<tr><td colspan="10">No partner-linked booked or sold plots are available.</td></tr>'}</tbody></table></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.print();
}

function reportScope(tool) {
  const name = String(tool || "").toLowerCase();
  if (/expense|daybook|cheque/.test(name))
    return {
      label: "Expense and daybook entries",
      modules: ["expenses", "daybook"],
    };
  if (/attendance|employee|calling|tele/.test(name))
    return {
      label: "Employee, attendance, calls and follow-ups",
      modules: ["hr", "attendance", "calls", "follow-up"],
    };
  if (
    /sales|plot|registry|possession|ownership|transfer|booking|payment/.test(
      name,
    )
  )
    return {
      label: "Plots, registrations and registry activity",
      modules: ["plot-management", "registration", "registry"],
    };
  if (/investor/.test(name))
    return { label: "Investor records", modules: ["investor"] };
  if (/farmer|kisan|land|khasra/.test(name))
    return {
      label: "Land and Kisan records",
      modules: ["kisan", "land-management"],
    };
  if (/promoter|partner|payout|bonanza/.test(name))
    return {
      label: "Partner and promoter records",
      modules: [
        "partner-management",
        "franchise-partners",
        "franchise-partner-accounts",
        "franchise-partner-transactions",
        "promoter",
      ],
    };
  if (/pendency|due/.test(name))
    return {
      label: "Follow-up and pending records",
      modules: [
        "follow-up",
        "calls",
        "pending-balance-report",
        "franchise-pendency",
        "franchise-dues",
      ],
    };
  return { label: "Company operations records", modules: null };
}

function ReportsPanel() {
  if (isAccount()) return <ExpenseReport />;
  if (!state.reportTool)
    return (
      <StaffLayout>
        <section className="page-head">
          <div>
            <div className="eyebrow">REPORTS</div>
            <h1>{"Reports & analysis"}</h1>
            <p className="hint">
              Open a report category from the reference dashboard to review the
              corresponding current records.
            </p>
          </div>
        </section>
        {staffChild(toolDirectory(reportSections, "report-tool", ""))}
      </StaffLayout>
    );
  if (state.reportTool === "Project / Block Income & Partner Work")
    return <ProjectBlockIncomeReport />;
  const scope = reportScope(state.reportTool);
  const records = state.records.filter(
    (record) => !scope.modules || scope.modules.includes(record.module),
  );
  const totals = {
    records: records.length,
    value: totalAmount(records),
    kept: records.filter((record) => record.kept).length,
    updated: [...records]
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 12),
  };
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">REPORTS</div>
          <h1>{asText(state.reportTool)}</h1>
          <p className="hint">
            {asText(scope.label)}
            {" — this report uses only its relevant live records."}
          </p>
        </div>
        <div className="action-row">
          <button className="btn btn-soft" data-action="download">
            Download CSV
          </button>
          <button className="btn btn-outline" data-action="report-home">
            All Reports
          </button>
        </div>
      </section>
      <section className="insight-grid">
        <article className="insight-card">
          <div className="insight-label">Records</div>
          <div className="insight-value">{staffChild(totals.records)}</div>
          <div className="insight-note">Relevant source entries</div>
        </article>
        <article className="insight-card">
          <div className="insight-label">Value</div>
          <div className="insight-value">
            {staffChild(formatMoney(totals.value))}
          </div>
          <div className="insight-note">Parsed saved values</div>
        </article>
        <article className="insight-card">
          <div className="insight-label">Kept</div>
          <div className="insight-value">{staffChild(totals.kept)}</div>
          <div className="insight-note">Marked attention records</div>
        </article>
      </section>
      <section className="panel mt-[20px]!">
        <div className="panel-head">
          <div>
            <h2>Recent relevant records</h2>
            <div className="hint">
              Use the CSV download for the full report data.
            </div>
          </div>
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <table className="plot-table">
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Title</th>
                  <th>Reference</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  staffList(
                    totals.updated.map((record) => (
                      <tr>
                        <td>
                          {asText(
                            modules.find(
                              (module) => module.id === record.module,
                            )?.label || record.module,
                          )}
                        </td>
                        <td>
                          <strong>{asText(record.title)}</strong>
                        </td>
                        <td>{asText(record.reference || "—")}</td>
                        <td>{asText(record.amount || "—")}</td>
                        <td>{asText(record.status)}</td>
                        <td>{staffChild(shortDate(record.updatedAt))}</td>
                      </tr>
                    )),
                  ) || (
                    <tr>
                      <td colSpan="6" className="empty">
                        No records found for this report.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </StaffLayout>
  );
}

export {
  expenseRecords,
  expenseData,
  expenseTotals,
  expenseCutout,
  Expenses,
  ReportsPanel,
  expensePrefix,
  printProjectBlockIncomeReport,
};
