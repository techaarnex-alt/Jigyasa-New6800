import { printMoneyHtml } from "./printMoney.js";
import { emiSchedule, monthName } from "./emi.js";
import { esc, showNotice } from "./session.js";
import { moneyValue } from "./Dashboard.jsx";
import { plotRecords, plotData, plotFinancials, plotArea } from "./Plots.jsx";
import { receiptStyles } from "./printStyles.js";
import { state } from "./state.js";
import { registrationData, todayInputValue } from "./Registration.jsx";
import { allotmentStyles } from "./printStyles.js";
import { recordStyles } from "./printStyles.js";

function registrationPdfValue(value) {
  return value === undefined || value === null || value === ""
    ? "—"
    : esc(value);
}

function registrationPdfAmount(value) {
  return value === undefined || value === null || value === ""
    ? "—"
    : printMoneyHtml(moneyValue(value));
}

function registrationPaymentDetails(record, data) {
  const linkedPlot = plotRecords().find((item) => {
    const plot = plotData(item);
    return (
      plot.project === data.project &&
      plot.block === data.block &&
      String(plot.number) === String(data.plotNumber)
    );
  });
  const plot = linkedPlot ? plotData(linkedPlot) : {};
  const receivedAmount = moneyValue(plot.bookingAmount || data.bookingAmount);
  const totalAmount = moneyValue(plot.saleValue || data.basicPrice);
  const paymentStatus = String(plot.paymentStatus || "").trim();
  const fullyPaid =
    /^fully paid$/i.test(paymentStatus) ||
    (totalAmount > 0 && receivedAmount >= totalAmount);
  return { plot, receivedAmount, totalAmount, paymentStatus, fullyPaid };
}

function documentWindow(title) {
  const popup = window.open("", "_blank", "width=860,height=760");
  if (!popup) {
    showNotice(
      "Your browser blocked the document window. Please allow pop-ups and try again.",
      "error",
    );
    return null;
  }
  popup.document.open();
  popup.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${receiptStyles}</style></head><body><main class="sheet">`,
  );
  return popup;
}

function finishDocument(popup, footer) {
  if (!popup) return;
  popup.document.write(
    `<footer class="foot">${footer}<br>Generated from the saved company record. Use the print dialog to save this document as a PDF.</footer></main></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.print();
}

function downloadPaymentReceipt(id) {
  const record = state.records.find(
    (item) => item.id === id && item.module === "registration",
  );
  if (!record)
    return showNotice("This registration could not be found.", "error");
  const data = registrationData(record),
    payment = registrationPaymentDetails(record, data);
  if (!(payment.receivedAmount > 0))
    return showNotice(
      "Add a received amount before creating a payment receipt.",
      "error",
    );
  const popup = documentWindow(
    `Payment Receipt ${data.formNumber || record.id}`,
  );
  if (!popup) return;
  const plotLabel = [
    data.project,
    data.block,
    data.plotNumber ? `Plot ${data.plotNumber}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  popup.document.write(
    `<header class="head"><div><div class="brand">JIGYASA GROUP OF COMPANIES</div><div class="sub">Payment acknowledgement</div></div><div class="meta">Receipt no. ${esc(`REC-${record.id}`)}<br>Date ${esc(data.bookingDate || todayInputValue())}</div></header><h1 class="title">Payment Receipt</h1><p>Received with thanks from <strong>${registrationPdfValue(data.name || record.title)}</strong> towards the property described below.</p><table class="details"><tbody><tr><th>Buyer name</th><td>${registrationPdfValue(data.name || record.title)}</td></tr><tr><th>Mobile number</th><td>${registrationPdfValue(data.mobile || record.contact)}</td></tr><tr><th>Property</th><td>${registrationPdfValue(plotLabel)}</td></tr><tr><th>Amount received</th><td class="amount">${printMoneyHtml(payment.receivedAmount)}</td></tr><tr><th>Payment mode</th><td>${registrationPdfValue(data.paymentMode)}</td></tr><tr><th>Property value</th><td>${payment.totalAmount ? printMoneyHtml(payment.totalAmount) : "—"}</td></tr><tr><th>Payment status</th><td>${registrationPdfValue(payment.paymentStatus || "Booking payment received")}</td></tr><tr><th>Reference / form no.</th><td>${registrationPdfValue(data.formNumber || record.id)}</td></tr></tbody></table><p>This receipt confirms the payment recorded above. It does not by itself transfer ownership of the property.</p><div class="sign"><div>Authorised Signatory<br>Jigyasa Group Of Companies</div></div>`,
  );
  finishDocument(popup, `Receipt ${esc(`REC-${record.id}`)}`);
}

function downloadPaymentNoc(id) {
  const record = state.records.find(
    (item) => item.id === id && item.module === "registration",
  );
  if (!record)
    return showNotice("This registration could not be found.", "error");
  const data = registrationData(record),
    payment = registrationPaymentDetails(record, data);
  if (!payment.fullyPaid)
    return showNotice(
      "A NOC can be issued only after this plot is marked Fully paid.",
      "error",
    );
  const popup = documentWindow(`NOC ${data.formNumber || record.id}`);
  if (!popup) return;
  const plotLabel = [
    data.project,
    data.block,
    data.plotNumber ? `Plot ${data.plotNumber}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  popup.document.write(
    `<header class="head"><div><div class="brand">JIGYASA GROUP OF COMPANIES</div><div class="sub">Property payment clearance</div></div><div class="meta">Certificate no. ${esc(`NOC-${record.id}`)}<br>Date ${esc(todayInputValue())}</div></header><h1 class="title">No Objection Certificate</h1><p>To whom it may concern,</p><p>This is to certify that <strong>${registrationPdfValue(data.name || record.title)}</strong>${data.address ? `, residing at ${registrationPdfValue(data.address)}` : ""}, is the recorded purchaser of <strong>${registrationPdfValue(plotLabel)}</strong>.</p><table class="details"><tbody><tr><th>Project</th><td>${registrationPdfValue(data.project)}</td></tr><tr><th>Block</th><td>${registrationPdfValue(data.block)}</td></tr><tr><th>Plot number</th><td>${registrationPdfValue(data.plotNumber)}</td></tr><tr><th>Plot area</th><td>${registrationPdfValue(payment.plot.area ? `${payment.plot.area} sq ft` : "")}</td></tr><tr><th>Recorded property value</th><td>${payment.totalAmount ? printMoneyHtml(payment.totalAmount) : "—"}</td></tr><tr><th>Payment status</th><td>Fully paid</td></tr></tbody></table><p>According to the company’s saved records, the full amount for this property has been received. Jigyasa Group Of Companies has no payment-related objection to the purchaser proceeding with the applicable property formalities, subject to verification of the original company records and all governing terms.</p><div class="sign"><div>Authorised Signatory<br>Jigyasa Group Of Companies</div></div>`,
  );
  finishDocument(popup, `NOC ${esc(`NOC-${record.id}`)}`);
}

function allotmentLetterDate(value) {
  if (!value) return todayInputValue();
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
}

function downloadAllotmentLetter(id) {
  const record = state.records.find(
    (item) => item.id === id && item.module === "registration",
  );
  if (!record)
    return showNotice("This registration could not be found.", "error");
  const data = registrationData(record),
    payment = registrationPaymentDetails(record, data),
    plot = payment.plot || {};
  const financials = plotFinancials(plot);
  const basicAmount = moneyValue(data.basicPrice) || financials.basicValue || 0;
  const plcPercent = moneyValue(plot.plcPercent) || 0;
  const plcAmount = plcPercent
    ? financials.plcAmount || (basicAmount * plcPercent) / 100
    : 0;
  const totalAmount = basicAmount + plcAmount;
  const plotAreaValue = plotArea(plot);
  const customerId = data.customerId || data.formNumber || `CUST-${record.id}`;
  const project = data.project || data.location || "Project";
  const plotLabel = data.plotNumber || "—";
  const siteAddress = data.siteAddress || data.location || "—";
  const plcDescription = plcPercent
    ? `PLC @ ${plcPercent}% of BSP`
    : "Not applicable";
  const amount = (value) => (value > 0 ? printMoneyHtml(value) : "—");
  const popup = window.open("", "_blank", "width=900,height=820");
  if (!popup) {
    showNotice(
      "Your browser blocked the allotment-letter window. Please allow pop-ups and try again.",
      "error",
    );
    return;
  }
  popup.document.open();
  popup.document
    .write(`<!doctype html><html><head><meta charset="utf-8"><title>Allotment Letter ${esc(data.formNumber || record.id)}</title><style>${allotmentStyles}</style></head><body><main class="letter">
    <div class="company">JIGYASA INFRATECH PRIVATE LIMITED</div><h1 class="heading">ALLOTMENT LETTER</h1>
    <section class="project"><span>Project:</span><span>${registrationPdfValue(project)}</span><span>Site Address:</span><span>${registrationPdfValue(siteAddress)}</span></section>
    <section><strong><u>IN FAVOUR OF:</u></strong><div class="customer"><span>To</span><strong>${registrationPdfValue(data.name || record.title)}</strong><strong class="customer-id">Customer ID: ${registrationPdfValue(customerId)}</strong><span>S/W/D of</span><strong>${registrationPdfValue(data.guardianName)}</strong><span></span><span>Address</span><strong>${registrationPdfValue(data.address)}</strong><span></span></div></section>
    <p class="subject">Subject: Intimation for allotment of plot no. ${registrationPdfValue(plotLabel)} at our project '${registrationPdfValue(project)}'</p><p class="salutation">Dear Sir/Madam,</p>
    <p class="intro">We are pleased to inform you that your request in the above referred application has been accepted by the company and you have been provisionally allotted a plot in the aforesaid project. The details of the provisionally allotted plot are as follows:</p>
    <table class="allotment-grid"><tbody><tr><td class="label">Project Name:</td><td class="value">${registrationPdfValue(project)}</td><td class="label">BSP Amount:</td><td class="value">${amount(basicAmount)}</td></tr><tr><td class="label">Plot No:</td><td class="value">${registrationPdfValue(plotLabel)}</td><td class="label">PLC Amount:</td><td class="value">${amount(plcAmount)}</td></tr><tr><td class="label">Size:</td><td class="value">${registrationPdfValue(plotAreaValue ? `${plotAreaValue} sq ft` : "")}</td><td class="label">Total (BSP + PLC):</td><td class="value">${amount(totalAmount)}</td></tr><tr><td class="label">PLC Description:</td><td class="value" colspan="3">${registrationPdfValue(plcDescription)}</td></tr></tbody></table>
    ${moneyValue(data.bookingAmount) > 0 ? `<p><strong>Booking amount paid</strong><br>${registrationPdfAmount(data.bookingAmount)}</p>` : ""}
    <p class="note">* Plot boundaries will be allotted before registry.</p><p class="plc-title">Preferential Location Attribute(s) charges are applicable where the allotted plot is:</p><ul class="plc-list"><li>Green facing: 10% of BSP</li><li>Corner plot: 10% of BSP</li><li>Corner plot abutting green: 15% of BSP</li><li>Corner and park facing plot: 10% of BSP</li><li>50 ft. wide road facing: 10% of BSP</li></ul>
    <p class="terms-intro">PLC charges will be applicable if your allotted plot has a preferential location. The location and area of the provisionally allotted plot are tentative and subject to change, if any. Your application and this allotment are subject to the terms of the application form, buyer agreement, schedule of payments, and all applicable company policies. Please quote your customer ID in all future correspondence.</p>
    <section class="page-two"><h2 class="terms-heading">Terms &amp; Conditions:</h2><ol class="terms"><li>The customer has paid the booking amount recorded in the company registration record as advance, which will be adjusted towards the purchase money on completion of the transaction.</li><li>The purchaser shall bear stamp duty, registration fees, drafting charges, and other incidental charges for the sale deed.</li><li>The sale deed shall be executed after receipt of the full consideration, in favour of the purchaser or the purchaser's nominee, as applicable.</li><li>The vendor assures the purchaser that the property is free from known encumbrances, charges, and mortgages, subject to verification of original records.</li><li>Allotment is on a first-come, first-served basis.</li><li>Final allotment remains at the discretion of the company, which may reject an application without assigning a reason.</li><li>If a cheque is dishonoured, the purchaser must arrange an alternative payment within the time specified by the company.</li><li>If payment is not submitted on time, the company may take action available under the application form and applicable law.</li><li>Late payment charges may apply to overdue instalments or custom payments.</li><li>The purchaser must complete registry formalities within the period notified by the company after payment and document requirements are satisfied.</li><li>If the company cannot confirm allotment for reasons attributable to the project, the purchaser's remedy will be governed by the signed application and applicable law.</li><li>PLCs are payable in addition to BSP wherever applicable.</li><li>The purchaser shall not transfer or resell the allotted plot without the company’s written approval, where required.</li><li>After possession, the purchaser shall have no claim against the developer for changes caused by ordinary maintenance, repairs, installations, or statutory requirements.</li><li>In case of the purchaser's death, the plot will devolve upon the legal heir(s), subject to required documentation.</li><li>Cancellation charges, if applicable, will be governed by the signed application form and the company's prevailing written policy.</li></ol><h3 class="jurisdiction">JURISDICTION:</h3><p class="jurisdiction-copy">Lucknow alone shall have jurisdiction in all matters arising out of or concerning this transaction.</p><div class="signature"><div>Date: ${esc(allotmentLetterDate(data.bookingDate))}<br>Place: Lucknow</div><div class="authority">Jigyasa Infratech Private Limited<br><em>(Signature of authority)</em></div></div></section><p class="footer-note">Generated from the saved registration record. Review the details and use the print dialog to save as PDF.</p></main></body></html>`);
  popup.document.close();
  popup.focus();
  popup.print();
}

function downloadRegistrationPdf(id, targetWindow = null) {
  const record = state.records.find(
    (item) => item.id === id && item.module === "registration",
  );
  if (!record) {
    targetWindow?.close();
    showNotice("This registration could not be found.", "error");
    return;
  }
  const data = registrationData(record);
  const plan = data.paymentPlan === "Installments" ? emiSchedule(data) : null;
  const schedule = plan
    ? `<h2>EMI schedule</h2><table><thead><tr><th>No.</th><th>Month</th><th>EMI</th><th>Balance left</th></tr></thead><tbody>${plan.rows
        .map((row) => `<tr><td>${row.number}</td><td>${esc(monthName(row.due))}</td><td>${printMoneyHtml(row.amount)}</td><td>${printMoneyHtml(row.balance)}</td></tr>`)
        .join("")}</tbody></table>`
    : "";
  const fields = [
    ["Registration form no.", data.formNumber || record.id],
    ["Booking date", data.bookingDate],
    ["Customer ID", data.customerId],
    ["Buyer name", data.name || record.title],
    ["Mobile number", data.mobile || record.contact],
    ["Email address", data.email],
    ["Address", data.address],
    ["Location applied for", data.location],
    ["Project", data.project],
    ["Block", data.block],
    ["Plot number", data.plotNumber],
    ...(data.partner ? [["Partner detail", data.partner]] : []),
    ...(data.partnerName ? [["Partner name", data.partnerName]] : []),
    ["Basic price", data.basicPrice, registrationPdfAmount],
    ["Booking amount", data.bookingAmount, registrationPdfAmount],
    ["Payment type", data.paymentPlan],
    ...(plan ? [["Monthly EMI", plan.monthly, printMoneyHtml], ["EMI term", `${plan.months} months`]] : []),
    ["Payment mode", data.paymentMode],
    ...(data.paymentMode === "UPI" && data.upiProof
      ? [["UPI transaction ID", data.upiTransactionId], ["Payer UPI ID", data.upiPayerId], ["Payment photo", "Attached in the software"]]
      : []),
    ...(data.paymentMode === "Cheque" && data.chequeProof
      ? [["Cheque number", data.chequeNumber], ["Cheque date", data.chequeDate], ["Bank", data.chequeBank], ["Branch", data.chequeBranch], ["Account holder", data.chequeHolder], ["Cheque photo", "Attached in the software"]]
      : []),
    ...(data.paymentMode === "RTGS / NEFT" && data.bankProof
      ? [["UTR number", data.bankUtr], ["Transfer date", data.bankTransferDate], ["Sender bank", data.bankSenderName], ["Sender account holder", data.bankSenderHolder], ["Receiver bank", data.bankReceiverName], ["Receiver account holder", data.bankReceiverHolder], ["Receiver account number", data.bankReceiverAccount], ["Receiver IFSC", data.bankReceiverIfsc], ["Transfer receipt", "Attached in the software"]]
      : []),
    ["Remark", data.remark],
  ];
  const rows = fields
    .map(
      ([label, value, renderValue = registrationPdfValue]) =>
        `<tr><th>${esc(label)}</th><td>${renderValue(value)}</td></tr>`,
    )
    .join("");
  const popup =
    targetWindow || window.open("", "_blank", "width=860,height=760");
  if (!popup) {
    showNotice(
      "Your browser blocked the PDF window. Please allow pop-ups and try again.",
      "error",
    );
    return;
  }
  popup.document.open();
  popup.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Registration ${esc(data.formNumber || record.id)}</title><style>${recordStyles}</style></head><body><header class="head"><div class="brand">JIGYASA GROUP OF COMPANIES</div><h1 class="title">Registration Booking Form</h1><div class="sub">Form no. ${registrationPdfValue(data.formNumber || record.id)} · Generated ${esc(new Date().toLocaleString("en-IN"))}</div></header><table><tbody>${rows}</tbody></table>${schedule}<footer class="foot">This document is generated from the saved registration record. In the print dialog, choose “Save as PDF” to download it.</footer></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.print();
}

export {
  registrationPaymentDetails,
  downloadRegistrationPdf,
  downloadAllotmentLetter,
  downloadPaymentReceipt,
  downloadPaymentNoc,
};
