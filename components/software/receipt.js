// The printed payment e-receipt and the payment list behind it.
import { esc } from "./session.js";
import { moneyValue } from "./Dashboard.jsx";
import { plotArea, plotData, plotFinancials } from "./Plots.jsx";
import { registrationData } from "./Registration.jsx";
import { registrationPaymentDetails } from "./documents.js";
import { currencyInWords, formatPrintMoney } from "./printMoney.js";
import { eReceiptStyles } from "./printStyles.js";
import { fitOnePage } from "./printFit.js";

export const company = {
  brand: "Jgyasa Enterprises",
  legalName: "Jgyasa Enterprises",
  receiptPhone: "+91-9918304444",
  address: "Sector 14/105 Vrindavan Yojan Telibagh Lucknow 226029",
  email: "info@jigyasainfratech.com",
  website: "www.jigyasainfratech.com",
  phone: "+91-9415087274",
};

const paise = (value) => Math.round(moneyValue(value) * 100);
export const money = (value) => "Rs." + formatPrintMoney(value).replace("₹", "");
export const date = (iso) => String(iso || "").split("-").reverse().join("/");

function bookingPlot(record, data) {
  const { cancellation } = record;
  // A cancelled booking has released its plot, so use the details kept with the cancellation.
  if (cancellation) return { plot: cancellation.plot ? plotData(cancellation.plot) : {}, total: paise(cancellation.total), received: paise(cancellation.paid) };
  const { plot, totalAmount } = registrationPaymentDetails(record, data);
  const total = paise(totalAmount);
  const aggregate = [plot.amountReceived, plot.bookingAmount, data.amountReceived].find(value => String(value ?? "").trim());
  const received = aggregate != null ? paise(aggregate) :
    paise(data.bookingAmount) + (record.payments || []).reduce((sum, item) => sum + paise(item.amount), 0);
  return { plot, total, received };
}

function bookingReference(data) {
  if (data.paymentMode === "UPI") return { reference: data.upiTransactionId };
  if (data.paymentMode === "Cheque") return { reference: data.chequeNumber, bank: data.chequeBank, branch: data.chequeBranch, bankDate: data.chequeDate };
  if (data.paymentMode === "RTGS / NEFT") return { reference: data.bankUtr, bank: data.bankSenderName || data.bankReceiverName, bankDate: data.bankTransferDate };
  return {};
}

export function paymentModeDetails({ mode, reference, bank, branch, bankDate }) {
  const method = String(mode || "").trim().toLowerCase();
  const details = method === "cheque" ? [
    ["Cheque no.", reference], ["Cheque date", date(bankDate)], ["Bank", bank], ["Branch", branch],
  ] : method === "upi" ? [
    ["UPI transaction ID", reference],
  ] : /rtgs|neft|bank transfer/.test(method) ? [
    ["UTR no.", reference], ["Transfer date", date(bankDate)], ["Bank", bank],
  ] : [];
  return details.filter(([, value]) => String(value ?? "").trim());
}

// Every payment with the total paid and the balance as they stood after it.
export function bookingPayments(record) {
  const data = registrationData(record);
  const { plot, total, received } = bookingPlot(record, data);
  const payments = record.payments || [];
  const booking = Math.min(paise(data.bookingAmount), received);
  const earlier = received - booking - payments.reduce((sum, item) => sum + paise(item.amount), 0);
  let after = received;
  const rows = payments.toReversed().map((item) => {
    const paidTotal = after;
    after -= paise(item.amount);
    return { ...item, paidTotal: paidTotal / 100 };
  }).toReversed();
  if (booking > 0)
    rows.unshift({ id: "", receiptNo: record.receiptNo, date: data.bookingDate, amount: booking / 100, mode: data.paymentMode, paidTotal: booking / 100, ...bookingReference(data) });
  return { data, plot, rows, total: total / 100, received: received / 100, balance: Math.max(total - received, 0) / 100, earlier: Math.max(earlier, 0) / 100 };
}

export function printReceipt(record, paymentId, popup) {
  const { data, plot, rows, total } = bookingPayments(record);
  const row = rows.find((item) => item.id === (paymentId || ""));
  if (!row) throw new Error("This payment could not be found.");
  const plc = data.totalPrice ? moneyValue(data.plcAmount) || 0 : plotFinancials(plot).plcAmount;
  const plcPercent = data.totalPrice ? data.plcPercent : plot.plcPercent;
  const development = data.totalPrice ? moneyValue(data.developmentCharges) || 0 : 0;
  const area = plotArea(plot);
  // The rate this booking was made at, which can differ from the plot's own rate.
  const plotRate = data.totalPrice && area ? Math.round((total - plc - development) / area * 100) / 100 : moneyValue(plot.rate);
  const balance = total ? money(Math.max(total - row.paidTotal, 0)) : "—";
  const project = data.project || "";
  const plotName = [data.block, data.plotNumber].filter(Boolean).join("-");
  const words = currencyInWords(formatPrintMoney(row.amount)).replace(/ Rupees?(?= (?:and|Only))/, "");
  const status = record.cancellation ? "Cancelled" : plot.status || "Booked";
  const lines = (items) => `<dl>${items.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value || "—")}</dd>`).join("")}</dl>`;

  popup.document.open();
  popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Payment Receipt ${esc(row.receiptNo)}</title><style>${eReceiptStyles}</style></head><body><main class="e-receipt">
    <header><div class="logo"><span><img src="${esc(window.location.origin)}/assets/jigyasa-brand.jpg" alt=""></span><div><strong>${company.brand}</strong></div></div>
    <div class="meta"><b class="legal">${company.legalName}</b><br><b>Receipt No:</b> ${esc(row.receiptNo)}<br><b>Receipt Date:</b> ${esc(date(row.date))}<br><b>Project Name:</b> ${esc(project)}<br><b>Contact No:</b> ${company.receiptPhone}</div></header>
    <h1>PAYMENT e-RECEIPT</h1><hr>
    <section class="customer"><b>CUSTOMER ID:</b> ${esc(data.customerId || data.formNumber || record.id)}<br><strong>${esc(data.name || record.title)}</strong><br>${data.address ? esc(data.address) + "<br>" : ""}<b>MOBILE NO:</b> ${esc(data.mobile || "—")}</section><hr>
    <section class="columns">${lines([
      ["Plot No./Project", `${plotName} (${project})`],
      ["Plot Rate", plotRate ? `${money(plotRate)} SQ/FT` : ""],
      ["Plot Amount", total ? money(total - plc - development) : ""],
      ["Due In Allotment", record.cancellation ? "Cancelled" : "Allotment Done"],
      ["Payment Plan", data.paymentPlan === "Installments" ? `Installments${data.emiMonths ? ` (${data.emiMonths} months)` : ""}` : "Full Payment/Custom Payment"],
      ["Additional Charges", [plc > 0 && `PLC ${plcPercent}%: ${money(plc)}`, development > 0 && `Development: ${money(development)}`].filter(Boolean).join(", ")],
    ])}${lines([
      ["Area", area ? `${area.toLocaleString("en-IN", { useGrouping: false })} (Sq. Feet)` : ""],
      ["Dimension", moneyValue(plot.width) && moneyValue(plot.height) ? `(${plot.width} X ${plot.height})` : ""],
      ["Plot Facing", plot.facing],
      ["Total Paid Amount", money(row.paidTotal)],
      ["Plot Status", status],
    ])}</section><hr>
    <h2>PAYMENT DETAILS</h2>
    <p class="paid"><b>Paid Amount</b><span>${esc(money(row.amount))} (${esc(words)})</span></p>
    <section class="columns">${lines([
      ["Payment Mode", row.mode || "Not recorded"],
      ["Payee Name", company.legalName],
    ])}${lines([
      ...paymentModeDetails(row),
      ...(total ? [["Balance Amount", balance]] : []),
    ])}</section><hr>
    <p class="welcome">Welcome To The ${company.legalName} &amp; Thank You For Associating With Us.</p>
    <p class="welcome">Your ${esc(status === "Booked" ? "Booked plot" : "plot")} is ${esc(plotName)} in ${esc(project)} and paid amount against your plot is total ${esc(money(row.paidTotal))}/-${total ? ` and balance amount is ${esc(balance)}/-` : ""}</p>
    <h3>Note –</h3><ol>
      <li>The receipt is subject to realization of cash, cheque and DD.</li>
      <li>This is merely a receipt against the cheque/draft/pay order received by the company based on information furnished by the applicant in the application and the allotment pursuant thereto is purely provisional and does not entitle the applicant to claim any right, title or interest of any nature whatsoever over the land/property.</li>
      <li>In case the cheque comprising booking amount is dishonored due to any reason whatsoever the applicant shall be deemed to be null and void and the allotment, if any, shall stand automatically cancelled/revoked/withdrawn without any notice to the applicant.</li>
      <li>This is computer generated receipt. No stamp required.</li></ol>
    <div class="sign">Jgyasa Enterprises<span></span><b>(AUTHORIZED SIGNATORY)</b></div><hr>
    <footer><b>Head Office:-</b> ${company.address}<br><b>Email:-</b> ${company.email}, <b>Website:-</b> ${company.website}<br><b>Contact No:-</b> ${company.phone}</footer>
  </main></body></html>`);
  popup.document.close();
  const logo = popup.document.querySelector("img");
  const print = () => {
    fitOnePage(popup.document.querySelector(".e-receipt"));
    popup.focus();
    popup.print();
  };
  if (logo.complete) print();
  else logo.onload = logo.onerror = print;
}
