// The printed client statement: when each payment came, how much, and what is left.
// Read from the booking and its plot, so it always matches Buyer Ledger and the receipts.
import { position } from "./BuyerLedger.jsx";
import { settlementOf } from "./Cancellation.jsx";
import { moneyValue } from "./Dashboard.jsx";
import { bookings } from "./LinkedData.jsx";
import { plotArea, plotFinancials } from "./Plots.jsx";
import { plotSides } from "./PlotCards.jsx";
import { statementStyles } from "./printStyles.js";
import { currencyInWords, formatPrintMoney } from "./printMoney.js";
import { bookingPayments, company, date, money } from "./receipt.js";
import { esc, showNotice } from "./session.js";

const today = () => new Date().toLocaleDateString("en-CA");
const words = (value) => currencyInWords(formatPrintMoney(value));
const text = (value) => esc(value || "—");

// Payments oldest first, each with the balance left after it.
export function statementRows({ rows, total, earlier }) {
  const list = rows.map((row) => ({
    date: row.date, receiptNo: row.receiptNo, mode: row.mode, amount: Number(row.amount), paidTotal: row.paidTotal,
    detail: row.id ? "Payment received" : "Booking amount",
    reference: [row.reference, row.bank].filter(Boolean).join(", "),
  }));
  // Entered on the plot without a date, so it is shown on its own line instead of being guessed.
  if (earlier > 0) {
    const at = list[0]?.detail === "Booking amount" ? 1 : 0;
    list.splice(at, 0, { detail: "Other payments received (date not recorded)", amount: earlier, paidTotal: earlier + (at ? list[0].paidTotal : 0) });
  }
  return list.map((row) => ({ ...row, balance: total ? Math.max(Math.round((total - row.paidTotal) * 100) / 100, 0) : null }));
}

const table = (columns, rows, foot = "") =>
  `<table><thead><tr>${columns.map(([label, kind]) => `<th class="${kind || ""}">${label}</th>`).join("")}</tr></thead>
  <tbody>${rows.map((row) => `<tr>${row.map((value, index) => `<td class="${columns[index][1] || ""}">${text(value)}</td>`).join("")}</tr>`).join("")
    || `<tr><td colspan="${columns.length}">No payment recorded yet.</td></tr>`}</tbody>${foot}</table>`;

function cancelledPart(cancellation) {
  const settled = settlementOf(cancellation);
  const left = settled.left > 0 ? "Still to be refunded to the buyer" : settled.left < 0 ? "Still to be received from the buyer" : "Settled, nothing left";
  return `<h2>Cancellation</h2>
    <p>Booking cancelled on <b>${esc(date(cancellation.date))}</b>. Paid before cancellation ${esc(money(cancellation.paid))}, cancellation charge ${esc(money(moneyValue(cancellation.charge)))}.</p>
    ${cancellation.settlements.length ? table([["Date"], ["Details"], ["Mode"], ["Reference"], ["Amount", "num"]],
      cancellation.settlements.map((item) => [date(item.date), item.type === "refund" ? "Refunded to buyer" : "Received from buyer", item.mode, item.reference, money(Number(item.amount))])) : ""}
    <p class="result"><b>${left}${settled.left ? ": " + esc(money(Math.abs(settled.left))) : ""}</b></p>`;
}

function statementPage(record) {
  const payments = bookingPayments(record);
  const { data, plot, total, received, balance } = payments;
  const { cancellation } = record;
  const list = statementRows(payments);
  const item = cancellation ? null : bookings().find((booking) => booking.record.id === record.id);
  const emi = item && position(item);
  const unpaid = emi?.status === "Due" ? emi.rows.filter((row) => row.left > 0) : [];
  const plc = data.totalPrice ? moneyValue(data.plcAmount) || 0 : plotFinancials(plot).plcAmount || 0;
  const development = data.totalPrice ? moneyValue(data.developmentCharges) || 0 : 0;
  const area = plotArea(plot);
  const lines = (items) => `<dl>${items.filter(Boolean).map(([label, value]) => `<dt>${esc(label)}</dt><dd>${text(value)}</dd>`).join("")}</dl>`;
  const box = (label, value, kind = "") => `<div class="${kind}"><span>${label}</span><strong>${esc(value)}</strong></div>`;

  return `<main class="statement">
    <header><div class="logo"><span><img src="${esc(window.location.origin)}/assets/jigyasa-brand.jpg" alt=""></span><div><strong>${company.brand}</strong><small>AN ISO : 9001 : 2015</small></div></div>
    <div class="meta"><b>${company.legalName}</b><br>${company.address}<br>${company.phone} · ${company.email}</div></header>
    <h1>CLIENT PAYMENT STATEMENT</h1>
    <p class="asof">Statement date: <b>${esc(date(today()))}</b></p>
    <section class="columns">${lines([
      ["Client name", data.name || record.title],
      ["Mobile", data.mobile || record.contact],
      ["Customer ID", data.customerId || data.formNumber || record.id],
      ["Address", data.address],
      ["Booking date", date(data.bookingDate)],
    ])}${lines([
      ["Project", data.project],
      ["Plot", [data.block && `Block ${String(data.block).replace(/^block\s+/i, "")}`, data.plotNumber && `Plot ${data.plotNumber}`].filter(Boolean).join(", ")],
      ["Size", [plotSides(plot), area && `${area.toLocaleString("en-IN")} sq ft`].filter(Boolean).join(" · ")],
      ["Payment plan", data.paymentPlan === "Installments" ? `EMI${data.emiMonths ? `, ${data.emiMonths} months` : ""}` : data.paymentPlan],
      ["Status", cancellation ? "Cancelled" : plot.status || "Booked"],
    ])}</section>
    <section class="summary">${box("Total price", total ? money(total) : "Not set")}${box("Received so far", money(received), "in")}${
      cancellation ? box("Status", "Cancelled", "left") : box("Balance left", total ? money(balance) : "—", "left")}</section>
    ${total && (plc || development) ? `<p class="breakup">Total price = Plot ${esc(money(total - plc - development))}${plc ? ` + PLC ${esc(money(plc))}` : ""}${development ? ` + Development charges ${esc(money(development))}` : ""}</p>` : ""}
    <h2>Payments received</h2>
    ${table([["No."], ["Date"], ["Details"], ["Receipt no."], ["Mode"], ["Cheque / UTR no."], ["Amount", "num"], ["Balance left", "num"]],
      list.map((row, index) => [index + 1, date(row.date), row.detail, row.receiptNo, row.mode, row.reference, money(row.amount), row.balance === null || cancellation ? "" : row.balance ? money(row.balance) : "Nil"]),
      list.length ? `<tfoot><tr><td colspan="6">Total received</td><td class="num">${esc(money(received))}</td><td class="num">${total && !cancellation ? esc(balance ? money(balance) : "Nil") : "—"}</td></tr></tfoot>` : "")}
    <p class="words"><b>Received in words:</b> ${esc(words(received))}${total && !cancellation ? `<br><b>Balance in words:</b> ${esc(balance ? words(balance) : "Nil. Full payment received.")}` : ""}</p>
    ${cancellation ? cancelledPart(cancellation) : ""}
    ${unpaid.length ? `<h2>EMI still to be paid</h2>
      <p>${emi.rows.length - unpaid.length} of ${emi.rows.length} EMI fully paid.${emi.overdue > 0 ? ` <b class="late">Overdue: ${esc(money(emi.overdue))}</b>` : ""}</p>
      ${table([["EMI no."], ["Due date"], ["EMI amount", "num"], ["Paid", "num"], ["Left", "num"], ["Status"]],
        unpaid.map((row) => [row.number, date(row.due), money(row.amount), row.paid ? money(row.paid) : "", money(row.left), row.state]))}` : ""}
    <div class="signs"><div><span></span>Client signature</div><div><span></span>For ${company.brand}<br>Authorised signatory</div></div>
    <footer>Cheque payments are subject to realisation. Please tell our office about any difference in this statement.</footer>
  </main>`;
}

// One page set for each booking, so a buyer with two plots gets both in one print.
// The window is opened by the click itself, otherwise the browser blocks it.
export function printStatement(records) {
  const popup = window.open("", "_blank", "width=900,height=900");
  if (!popup) return showNotice("Your browser blocked the statement window. Please allow pop-ups and try again.", "error");
  try {
    const pages = records.map(statementPage).join("");
    popup.document.open();
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Statement ${esc(records[0].title)}</title><style>${statementStyles}</style></head><body>${pages}</body></html>`);
    popup.document.close();
  } catch (error) {
    popup.close();
    return showNotice(error.message, "error");
  }
  const logo = popup.document.querySelector("img");
  const print = () => {
    popup.focus();
    popup.print();
  };
  if (logo.complete) print();
  else logo.onload = logo.onerror = print;
}
