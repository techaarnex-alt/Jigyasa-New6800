import { bookingTotal } from "./booking-price.js";
export function createCancellationService({ randomBytes }) {
// Buyers > Cancellation: cancelling a booking and settling the money afterwards.
// A cancelled booking is never deleted. It keeps a "cancellation" note with what
// was paid, what is deducted, the monthly plan and every refund or receipt that
// follows. A cancellation is final: it cannot be undone.

const modes = ["Cash", "UPI", "Cheque", "RTGS/NEFT"];
const num = value => Number(String(value ?? "").replace(/[^\d.-]/g, "")) || 0;
const paise = value => Math.round(num(value) * 100);
const text = (value, limit) => String(value ?? "").trim().slice(0, limit);
const newId = () => randomBytes(10).toString("hex");

function parse(record, prefix) {
  if (!String(record?.notes || "").startsWith(prefix)) return {};
  try { return JSON.parse(record.notes.slice(prefix.length)) || {}; } catch { return {}; }
}

function validDate(value) {
  const date = text(value, 10);
  // Indian time, so that "today" is accepted just after midnight.
  const today = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && date <= today ? date : "";
}

function findPlot(records, booking, bookingId) {
  return records.filter(item => item.module === "plot-management")
    .map(record => ({ record, data: parse(record, "PLOT_MANAGEMENT:") }))
    .find(({ data }) => data.project === booking.project && (data.block || "") === (booking.block || "") &&
      String(data.number) === String(booking.plotNumber) && (!data.registrationId || data.registrationId === bookingId));
}

// Positive: still to be refunded to the buyer. Negative: still to be collected.
function pending(cancellation) {
  const settled = cancellation.settlements.reduce((sum, item) => sum + paise(item.amount), 0);
  const due = paise(cancellation.paid) - paise(cancellation.charge);
  return due >= 0 ? due - settled : due + settled;
}

// The pending amount is paid in equal monthly instalments from the start date.
function makePlan(cancellation, months, start) {
  const count = Number(months);
  if (!Number.isInteger(count) || count < 1 || count > 24) return null;
  const done = cancellation.settlements.reduce((sum, item) => sum + paise(item.amount), 0);
  return { months: count, start, amount: Math.abs(pending(cancellation)) / 100, before: done / 100 };
}

function log(data, session, action, record, at) {
  data.activity = data.activity || [];
  data.activity.unshift({ id: newId(), action, module: record.module, title: record.title,
    reference: record.reference, status: record.status, by: session.name, at });
  data.activity = data.activity.slice(0, 1000);
}

function cancel(data, record, input, session, at, photoExists) {
  if (record.cancellation) return { status: 409, error: "This booking is already cancelled." };
  const booking = parse(record, "REGISTRATION_FORM:");
  const found = findPlot(data.records, booking, record.id);
  const total = paise(bookingTotal(booking, found?.data.saleValue || booking.basicPrice));
  let paid = paise(found?.data.bookingAmount || booking.bookingAmount);
  if (/^fully paid$/i.test(String(found?.data.paymentStatus || "").trim())) paid = total;
  const date = validDate(input.date);
  if (!date) return { status: 400, error: "Enter the cancellation date. It cannot be in the future." };
  const reason = text(input.reason, 300);
  if (!reason) return { status: 400, error: "Write the reason for cancellation." };
  const charge = input.charge === "" || input.charge == null ? 0 : Number(input.charge);
  if (!Number.isFinite(charge) || charge < 0 || paise(charge) > Math.max(total, paid))
    return { status: 400, error: "The deduction must be between 0 and the plot value." };
  const application = text(input.application, 40);
  if (!photoExists(application)) return { status: 400, error: "Attach a photo of the cancellation application." };
  const cancellation = { date, reason, application, charge: paise(charge) / 100, paid: paid / 100, total: total / 100,
    previousStatus: record.status, by: session.name, settlements: [] };
  if (pending(cancellation)) {
    cancellation.plan = makePlan(cancellation, input.months, date);
    if (!cancellation.plan) return { status: 400, error: "Select the EMI months, from 1 to 24." };
  }
  record.cancellation = cancellation;
  record.status = "Cancelled";
  let plotRecord;
  // Release the plot so that it can be booked again. The old details stay on record.
  if (found?.data.registrationId === record.id || (found && !found.data.registrationId)) {
    const { record: plot, data: details } = found;
    record.cancellation.plot = { id: plot.id, notes: plot.notes, status: plot.status };
    const { registrationId, buyerName, buyerMobile, bookingAmount, amountReceived, bookingDate, saleDate,
      paymentStatus, commissionSource, ...free } = details;
    plotRecord = { ...plot, status: "Available", notes: "PLOT_MANAGEMENT:" + JSON.stringify({ ...free, status: "Available" }), updatedAt: at };
    data.records[data.records.indexOf(plot)] = plotRecord;
  }
  return { plotRecord, action: "Booking cancelled" };
}

function plan(record, input) {
  const cancellation = record.cancellation;
  if (!cancellation) return { status: 409, error: "Cancel the booking first." };
  if (cancellation.plan) return { status: 409, error: "The EMI is already set for this cancellation." };
  if (!pending(cancellation)) return { status: 409, error: "This cancellation is already settled." };
  const made = makePlan(cancellation, input.months, validDate(new Date(Date.now() + 330 * 60 * 1000).toISOString()));
  if (!made) return { status: 400, error: "Select the EMI months, from 1 to 24." };
  cancellation.plan = made;
  return { action: "Cancellation EMI set" };
}

// For a booking cancelled before the photo was asked for.
function attachApplication(record, input, photoExists) {
  const cancellation = record.cancellation;
  if (!cancellation) return { status: 409, error: "Cancel the booking first." };
  if (cancellation.application) return { status: 409, error: "The application photo is already saved." };
  const application = text(input.application, 40);
  if (!photoExists(application)) return { status: 400, error: "Attach a photo of the cancellation application." };
  cancellation.application = application;
  return { action: "Cancellation application added" };
}

function settle(record, input, session, at) {
  const cancellation = record.cancellation;
  if (!cancellation) return { status: 409, error: "Cancel the booking first." };
  const left = pending(cancellation);
  if (!left) return { status: 409, error: "This cancellation is already settled." };
  const amount = paise(input.amount);
  if (amount <= 0 || amount > Math.abs(left))
    return { status: 400, error: "Enter an amount up to " + (Math.abs(left) / 100) + "." };
  const date = validDate(input.date);
  if (!date || date < cancellation.date) return { status: 400, error: "The payment date must be between the cancellation date and today." };
  const mode = modes.includes(input.mode) ? input.mode : "";
  if (!mode) return { status: 400, error: "Choose how the money was paid." };
  const reference = text(input.reference, 80);
  if (mode !== "Cash" && !reference) return { status: 400, error: "Enter the transaction, UTR or cheque number." };
  cancellation.settlements.push({ id: newId(), type: left > 0 ? "refund" : "collection", date, amount: amount / 100, mode, reference, by: session.name, at });
  return { action: left > 0 ? "Cancellation refund paid" : "Cancellation charge received" };
}

async function handleCancellation(request, response, pathname, session, { send, isAdmin, readBody, readDatabase, writeDatabase, serializeDatabaseMutation, photoExists }) {
  const match = /^\/api\/bookings\/([^/]+)\/(cancel|settlement|plan|application)$/.exec(pathname);
  if (!match || request.method !== "POST") return send(response, 404, { error: "API route not found." });
  if (!isAdmin(session)) return send(response, 403, { error: "Only an administrator can cancel a booking or record its refund." });
  const input = await readBody(request);
  return serializeDatabaseMutation(async () => {
    const data = await readDatabase();
    const record = data.records.find(item => item.id === decodeURIComponent(match[1]) && item.module === "registration");
    if (!record) return send(response, 404, { error: "Booking not found." });
    const at = new Date().toISOString();
    const result = match[2] === "cancel" ? cancel(data, record, input, session, at, photoExists)
      : match[2] === "settlement" ? settle(record, input, session, at)
      : match[2] === "application" ? attachApplication(record, input, photoExists) : plan(record, input);
    if (result.error) return send(response, result.status, { error: result.error });
    record.updatedAt = at;
    log(data, session, result.action, record, at);
    await writeDatabase(data);
    return send(response, 200, { record, ...(result.plotRecord ? { plotRecord: result.plotRecord } : {}) });
  });
}

return { handleCancellation, findPlot, newId, paise, parse, text, validDate };

}
