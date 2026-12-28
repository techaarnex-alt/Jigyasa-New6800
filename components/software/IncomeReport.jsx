// Account > Project Income Report: what each project and block earns after company cost and
// partner commission. Everything is read from Plot Management, Registration and Partner Management.
import { useUpdates } from "./liveSignals.js";
import { PagedTable } from "./Paged.jsx";
import { useEffect, useState } from "react";
import { showDate } from "./cellValue.jsx";
import { formatMoney, insightCard } from "./Dashboard.jsx";
import { StaffLayout } from "./Layout.jsx";
import { bookings } from "./LinkedData.jsx";
import { partnerData, partnerRecords } from "./Partners.jsx";
import { normalizePlotStatus, plotData, plotFinancials, plotRecords } from "./Plots.jsx";
import { printMoneyHtml } from "./printMoney.js";
import { incomeReportStyles } from "./printStyles.js";
import { api, esc, showNotice } from "./session.js";
import { state } from "./state.js";

const placeKey = (project, block, number) =>
  [project, block, number].map((value) => String(value || "").trim().toLowerCase()).join("\u0000");

export function incomeData(sales) {
  const partners = new Map(partnerRecords().map((record) => [record.id, partnerData(record).name || record.title]));
  const booked = new Map(bookings().map((item) => [placeKey(item.data.project, item.data.block, item.data.plotNumber), item]));
  const commissions = new Map(
    (sales?.assignments || [])
      .filter((sale) => !["Cancelled", "Rejected"].includes(sale.status))
      .map((sale) => [placeKey(sale.project, sale.block, sale.plotNumber), sale]),
  );
  const groups = new Map();
  const work = [];
  const plots = [];
  let noCost = 0;
  for (const record of plotRecords()) {
    const plot = plotData(record);
    const status = normalizePlotStatus(plot.status);
    if (!["Booked", "Sold"].includes(status)) continue;
    const project = plot.project || "Project not specified";
    const block = plot.block || "No block";
    const key = placeKey(plot.project, plot.block, plot.number);
    const booking = booked.get(key);
    const financial = plotFinancials(plot);
    const sale = booking?.total || financial.saleValue;
    // A sale assigned in Partner Management has its commission there; older plots carry their own.
    const assigned = commissions.get(key);
    const commission = assigned ? assigned.earned / 100 : financial.partnerCommission;
    const partner = assigned?.agentName ||
      (plot.partnerId && plot.commissionSource !== "sales" ? partners.get(plot.partnerId) || plot.partnerId : "");
    if (!financial.companyValue) noCost += 1;
    const groupKey = placeKey(project, block);
    const group = groups.get(groupKey) || { project, block, booked: 0, sold: 0, sale: 0, cost: 0, commission: 0, income: 0 };
    group[status.toLowerCase()] += 1;
    group.sale += sale;
    group.cost += financial.companyValue;
    group.commission += commission;
    group.income += sale - financial.companyValue - commission;
    groups.set(groupKey, group);
    plots.push({ record, status, sale, cost: financial.companyValue, commission, income: sale - financial.companyValue - commission });
    if (partner)
      work.push({ project, block, partner, plot: plot.number, buyer: booking?.name || plot.buyerName, status, sale, commission, date: booking?.date || plot.bookingDate });
  }
  const order = (a, b) =>
    a.project.localeCompare(b.project) || a.block.localeCompare(b.block) ||
    String(a.plot || "").localeCompare(String(b.plot || ""), undefined, { numeric: true });
  const rows = [...groups.values()].sort(order);
  const total = { booked: 0, sold: 0, sale: 0, cost: 0, commission: 0, income: 0 };
  for (const row of rows) for (const name of Object.keys(total)) total[name] += row[name];
  return { rows, total, work: work.sort(order), plots, noCost };
}

const summaryColumns = ["Project", "Block", "Booked", "Sold", "Sale value", "Company cost", "Partner commission", "Net income"];
const workColumns = ["Project", "Block", "Plot", "Partner", "Buyer", "Status", "Sale value", "Commission", "Booking date"];
const summaryRow = (row, money) => [row.project, row.block, row.booked, row.sold, money(row.sale), money(row.cost), money(row.commission), money(row.income)];
const workRow = (row, money) => [row.project, row.block, row.plot, row.partner, row.buyer || "—", row.status, money(row.sale), money(row.commission), showDate(row.date) || "—"];

function printReport({ rows, total, work, noCost }) {
  const popup = window.open("", "_blank", "width=1200,height=800");
  if (!popup) return showNotice("Your browser blocked the print window. Please allow pop-ups and try again.", "error");
  const line = (cells, tag = "td") => `<tr>${cells.map((cell) => `<${tag}>${cell}</${tag}>`).join("")}</tr>`;
  const safe = (cells, moneyAt) => cells.map((cell, index) => (moneyAt.includes(index) ? cell : esc(cell)));
  const empty = (columns, text) => `<tr><td colspan="${columns.length}">${text}</td></tr>`;
  popup.document.open();
  popup.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Project Income Report</title><style>${incomeReportStyles}</style></head><body><h1>Project Income Report</h1><p>Net income is sale value less company cost and partner commission.${noCost ? ` ${noCost} plot(s) have no company rate, so their cost is counted as zero.` : ""}</p><div class="meta">Generated ${esc(new Date().toLocaleString("en-IN"))} · Prepared by ${esc(state.user?.name || "")}</div><h2>Income by project and block</h2><table><thead>${line(summaryColumns, "th")}</thead><tbody>${rows.map((row) => line(safe(summaryRow(row, printMoneyHtml), [4, 5, 6, 7]))).join("") || empty(summaryColumns, "No booked or sold plots.")}</tbody><tfoot>${line(safe(summaryRow({ project: "Grand total", block: "", ...total }, printMoneyHtml), [4, 5, 6, 7]))}</tfoot></table><h2>Partner sales</h2><table><thead>${line(workColumns, "th")}</thead><tbody>${work.map((row) => line(safe(workRow(row, printMoneyHtml), [6, 7]))).join("") || empty(workColumns, "No partner sales.")}</tbody></table></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.print();
}

function ReportTable({ title, hint, columns, rows, footer, empty }) {
  return (
    <section className="panel mt-[20px]!">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <div className="hint">{hint}</div>
        </div>
        {rows.length > 0 && (
          <button type="button" className="btn btn-soft btn-small" data-action="download">Download Excel (CSV)</button>
        )}
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table stack-table">
            <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>{row.map((value, cell) => <td key={cell} data-label={columns[cell]}>{value}</td>)}</tr>
              ))}
              {footer && rows.length > 0 && (
                <tr className="income-total" data-total="">{footer.map((value, cell) => <td key={cell} data-label={columns[cell]}><strong>{value}</strong></td>)}</tr>
              )}
              {!rows.length && <tr><td colSpan={columns.length} className="empty">{empty}</td></tr>}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

export function IncomeReport() {
  const [sales, setSales] = useState(null);
  const [error, setError] = useState("");
  const update = useUpdates();
  useEffect(() => {
    let active = true;
    api("/api/sales-commission").then(
      (result) => active && setSales(result),
      (failure) => active && setError(failure.message),
    );
    return () => {
      active = false;
    };
  }, [update]);
  const report = sales && incomeData(sales);
  const plotItems = (field) =>
    report.plots.filter((plot) => plot[field]).map(({ record, status, ...plot }) => ({ record, status, value: formatMoney(plot[field]) }));
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">ACCOUNT</div>
          <h1>Project Income Report</h1>
          <p className="hint">Income from booked and sold plots: sale value less company cost and partner commission.</p>
        </div>
        {report && (
          <div className="action-row">
            <button type="button" className="btn btn-gold" onClick={() => printReport(report)}>Print report</button>
          </div>
        )}
      </section>
      {!report && <div className="panel panel-body" role="status">{error || "Working out the income…"}</div>}
      {report && (
        <>
          <section className="insight-grid">
            {insightCard("Sale value", formatMoney(report.total.sale), `${report.total.booked} booked · ${report.total.sold} sold`, plotItems("sale"))}
            {insightCard("Company cost", formatMoney(report.total.cost), "From the company rate of each plot", plotItems("cost"))}
            {insightCard("Partner commission", formatMoney(report.total.commission), "Whole commission on these sales", plotItems("commission"))}
            {insightCard("Net income", formatMoney(report.total.income), "After cost and commission", plotItems("income"))}
          </section>
          {report.noCost > 0 && (
            <p className="income-note" role="note">
              {report.noCost} booked or sold {report.noCost === 1 ? "plot has" : "plots have"} no company rate or size, so {report.noCost === 1 ? "its" : "their"} cost is counted as ₹0 and net income looks higher. Add them in Plot Management.
            </p>
          )}
          <ReportTable title="Income by project and block" hint="Sale value includes PLC and development charges."
            columns={summaryColumns} rows={report.rows.map((row) => summaryRow(row, formatMoney))}
            footer={summaryRow({ project: "Grand total", block: "", ...report.total }, formatMoney)}
            empty="No plot has been booked or sold yet." />
          <ReportTable title="Partner sales" hint="Booked and sold plots that belong to a partner."
            columns={workColumns} rows={report.work.map((row) => workRow(row, formatMoney))}
            empty="No booked or sold plot belongs to a partner." />
        </>
      )}
    </StaffLayout>
  );
}
