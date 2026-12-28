import { bookingTotal } from "./booking-price.js";
export function createPaymentService({ findPlot, newId, paise, parse, text, validDate }) {
// Registration > Receipt: payments received after the booking amount, and receipt numbers.
// Each payment is kept on the booking and added to the received amount of its plot.

// The first receipt this software prints gets this number.
const firstReceiptNumber = 1;
const modes = ["Cash", "UPI", "Cheque", "RTGS/NEFT"];

function nextReceipt(data) {
  const used = data.records.flatMap(record => [record.receiptNo, ...(record.payments || []).map(item => item.receiptNo)]).map(Number).filter(Boolean);
  const next = used.reduce((high, number) => Math.max(high, number + 1), Math.max(data.nextReceipt || 0, firstReceiptNumber));
  data.nextReceipt = next + 1;
  return String(next).padStart(9, "0");
}

// Writes the new received amount to the linked plot, which every ledger reads.
function changeReceived(data, found, change, total, at) {
  const { record: plot, data: details } = found;
  const received = paise(details.bookingAmount) + change;
  const next = { ...details, bookingAmount: String(received / 100),
    ...(details.amountReceived ? { amountReceived: String((paise(details.amountReceived) + change) / 100) } : {}),
    paymentStatus: total > 0 && received >= total ? "Fully paid" : "Part payment" };
  const plotRecord = { ...plot, notes: "PLOT_MANAGEMENT:" + JSON.stringify(next), updatedAt: at };
  data.records[data.records.indexOf(plot)] = plotRecord;
  return plotRecord;
}

function linked(data, record) {
  const booking = parse(record, "REGISTRATION_FORM:");
  const found = findPlot(data.records, booking, record.id);
  if (!found) return null;
  if (!found.data.bookingAmount) found.data.bookingAmount = String(booking.bookingAmount || "0");
  return { booking, found, total: paise(bookingTotal(booking, found.data.saleValue || booking.basicPrice)) };
}

function add(data, record, input, session, at) {
  if (record.cancellation) return { status: 409, error: "This booking is cancelled. Select Cancellation in Buyers > Buyer Ledger for its money." };
  const link = linked(data, record);
  if (!link) return { status: 409, error: "The plot of this booking was not found in Plot Management." };
  const { booking, found, total } = link;
  if (/^fully paid$/i.test(String(found.data.paymentStatus || "").trim())) return { status: 409, error: "This plot is already fully paid." };
  const amount = paise(input.amount);
  const left = total - paise(found.data.bookingAmount);
  if (amount <= 0) return { status: 400, error: "Enter the amount received." };
  if (total > 0 && amount > left) return { status: 400, error: "The balance is only " + left / 100 + "." };
  const date = validDate(input.date);
  if (!date || date < String(booking.bookingDate || "")) return { status: 400, error: "The payment date must be between the booking date and today." };
  if (!modes.includes(input.mode)) return { status: 400, error: "Choose the payment mode." };
  const reference = text(input.reference, 80);
  if (input.mode !== "Cash" && !reference) return { status: 400, error: "Enter the transaction, UTR or cheque number." };
  const payment = { id: newId(), receiptNo: nextReceipt(data), date, amount: amount / 100, mode: input.mode, reference,
    bank: text(input.bank, 80), by: session.name, at };
  const plotRecord = changeReceived(data, found, amount, total, at);
  record.payments = [...(record.payments || []), payment];
  return { plotRecord, paymentId: payment.id, action: "Payment received" };
}

function removeLast(data, record, input, at) {
  if (record.cancellation) return { status: 409, error: "This booking is cancelled, so its payments cannot be changed." };
  const last = record.payments?.at(-1);
  if (!last || last.id !== input.paymentId) return { status: 409, error: "Only the latest payment can be removed." };
  const link = linked(data, record);
  if (!link || paise(link.found.data.bookingAmount) < paise(last.amount)) return { status: 409, error: "This payment no longer matches the plot. Correct the amount in Plot Management." };
  const plotRecord = changeReceived(data, link.found, -paise(last.amount), link.total, at);
  record.payments = record.payments.slice(0, -1);
  return { plotRecord, action: "Payment removed" };
}

async function handlePayments(request, response, pathname, session, { send, isAdmin, canModifyRecord, readBody, readDatabase, writeDatabase, serializeDatabaseMutation }) {
  const match = /^\/api\/bookings\/([^/]+)\/(payment|remove-payment|booking-receipt)$/.exec(pathname);
  if (!match || request.method !== "POST") return send(response, 404, { error: "API route not found." });
  const input = await readBody(request);
  return serializeDatabaseMutation(async () => {
    const data = await readDatabase();
    const record = data.records.find(item => item.id === decodeURIComponent(match[1]) && item.module === "registration");
    if (!record) return send(response, 404, { error: "Booking not found." });
    if (!canModifyRecord(session, record)) return send(response, 403, { error: "You do not have access to registration payments." });
    if (match[2] === "remove-payment" && !isAdmin(session)) return send(response, 403, { error: "Only an administrator can remove a payment." });
    const at = new Date().toISOString();
    let result = {};
    if (match[2] === "payment") result = add(data, record, input, session, at);
    else if (match[2] === "remove-payment") result = removeLast(data, record, input, at);
    else record.receiptNo ||= nextReceipt(data);
    if (result.error) return send(response, result.status, { error: result.error });
    if (result.action) {
      record.updatedAt = at;
      data.activity = [{ id: newId(), action: result.action, module: record.module, title: record.title, reference: record.reference,
        status: record.status, by: session.name, at }, ...(data.activity || [])].slice(0, 1000);
    }
    await writeDatabase(data);
    return send(response, 200, { record, paymentId: result.paymentId, ...(result.plotRecord ? { plotRecord: result.plotRecord } : {}) });
  });
}

return { handlePayments };

}
