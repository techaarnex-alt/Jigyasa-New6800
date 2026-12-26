// Forms for Buyers > Cancellation: cancel a booking, then pay or collect the money in monthly instalments.
// A cancellation is final. It is "Settled" only when every instalment is paid.
import { useState } from "react";
import { state } from "./state.js";
import { api, showNotice } from "./session.js";
import { renderApp } from "./screens.jsx";
import { monthName, rupees, splitMonthly } from "./emi.js";
import { usePhotoUpload } from "./UpiProof.jsx";

const today = () => new Date().toLocaleDateString("en-CA");
const modes = ["Cash", "UPI", "Cheque", "RTGS/NEFT"];
const showDate = (iso) => iso.split("-").reverse().join("-");
const paise = (value) => Math.round((Number(value) || 0) * 100);

// Positive: still to be refunded. Negative: still to be collected from the buyer.
export function settlementOf(cancellation) {
  const due = paise(cancellation.paid) - paise(cancellation.charge);
  const done = cancellation.settlements.reduce((sum, item) => sum + paise(item.amount), 0);
  const left = due >= 0 ? due - done : due + done;
  // Payments are set against the oldest instalments first.
  const plan = cancellation.plan;
  let paidToPlan = plan ? done - paise(plan.before) : 0;
  const rows = ((plan && splitMonthly(paise(plan.amount), plan.months, plan.start)?.rows) || []).map((row) => {
    const paid = Math.min(Math.max(paidToPlan, 0), paise(row.amount));
    paidToPlan -= paid;
    const rest = paise(row.amount) - paid;
    return { ...row, paid: paid / 100, left: rest / 100, state: !rest ? "Paid" : row.due < today() ? "Overdue" : paid ? "Part paid" : "Upcoming" };
  });
  return {
    rows,
    next: rows.find((row) => row.left > 0),
    emisPaid: rows.filter((row) => !row.left).length,
    due: due / 100,
    done: done / 100,
    left: left / 100,
    status: left > 0 ? "Refund pending" : left < 0 ? "To collect" : "Settled",
  };
}

async function send(id, action, body, message) {
  const result = await api(`/api/bookings/${encodeURIComponent(id)}/${action}`, { method: "POST", body: JSON.stringify(body) });
  for (const record of [result.record, result.plotRecord].filter(Boolean)) {
    const index = state.records.findIndex((item) => item.id === record.id);
    if (index >= 0) state.records[index] = record;
  }
  renderApp();
  showNotice(message);
}

function Form({ title, note, submit, onSubmit, onClose, children }) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel cancel-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <div className="hint">{note}</div>
        </div>
      </div>
      <form
        className="panel-body cancel-form"
        ref={(node) => node && !node.dataset.shown && (node.dataset.shown = "1", node.closest(".panel").scrollIntoView({ block: "start" }))}
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          try {
            await onSubmit();
            onClose();
          } catch (error) {
            showNotice(error.message, "error");
            setBusy(false);
          }
        }}
      >
        {children}
        <div className="cancel-actions">
          <button type="submit" className="btn btn-gold" disabled={busy}>{submit}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Close</button>
        </div>
      </form>
    </section>
  );
}

function MonthsField({ amount, start, refund, months, onChange }) {
  const plan = months ? splitMonthly(paise(amount), Number(months), start) : null;
  return (
    <>
      <label className="plot-field"><span>{refund ? "Refund EMI: in how many months" : "Collection EMI: in how many months"}</span>
        <select value={months} onChange={(event) => onChange(event.target.value)} required>
          <option value="" disabled>Select months</option>
          {Array.from({ length: 24 }, (_, index) => index + 1).map((count) => (
            <option key={count} value={count}>{count === 1 ? "1 month (one payment)" : `${count} months`}</option>
          ))}
        </select></label>
      {plan && (
        <div className="cancel-wide">
          <p className="cancel-result"><b>{rupees(plan.monthly)}</b> per month for <b>{plan.months} month{plan.months === 1 ? "" : "s"}</b>. First EMI on <b>{showDate(plan.rows[0].due)}</b>.</p>
          <div className="emi-table">
            <table>
              <thead><tr><th>No.</th><th>Month</th><th>EMI</th><th>Balance left</th></tr></thead>
              <tbody>
                {plan.rows.map((row) => (
                  <tr key={row.number}><td>{row.number}</td><td>{monthName(row.due)}</td><td>{rupees(row.amount)}</td><td>{rupees(row.balance)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

// For bookings cancelled before instalments were added: splits what is still pending.
export function PlanForm({ item, onClose }) {
  const { left } = settlementOf(item.record.cancellation);
  const [months, setMonths] = useState("");
  return (
    <Form
      title={`Set EMI: ${item.name}, ${item.where}`}
      note={`${rupees(Math.abs(left))} is still ${left > 0 ? "to be refunded" : "to be collected"}. The months cannot be changed later.`}
      submit="Save EMI"
      onClose={onClose}
      onSubmit={() => send(item.record.id, "plan", { months }, "EMI saved.")}
    >
      <MonthsField amount={Math.abs(left)} start={today()} refund={left > 0} months={months} onChange={setMonths} />
    </Form>
  );
}

function ApplicationPhoto({ photo, hidden = false }) {
  return (
    <div className="cancel-wide cancel-application" hidden={hidden}>
      <label className="plot-field"><span>* Photo of the cancellation application</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" required={!hidden && !photo.proof} onChange={photo.choose} /></label>
      {photo.busy && <p className="hint">Uploading photo…</p>}
      {photo.preview && <img className="upi-proof-preview" src={photo.preview} alt="Cancellation application" />}
    </div>
  );
}

// For bookings cancelled before the photo was asked for.
export function ApplicationForm({ item, onClose }) {
  const photo = usePhotoUpload("", "Application photo attached. Choose Save photo to keep it.");
  return (
    <Form
      title={`Application photo: ${item.name}, ${item.where}`}
      note="Add the photo of the buyer’s cancellation application."
      submit="Save photo"
      onClose={onClose}
      onSubmit={() => send(item.record.id, "application", { application: photo.proof }, "Application photo saved.")}
    >
      <ApplicationPhoto photo={photo} />
    </Form>
  );
}

export function CancelForm({ item, onClose }) {
  const [date, setDate] = useState(today());
  const [charge, setCharge] = useState("");
  const [reason, setReason] = useState("");
  const photo = usePhotoUpload("", "Application photo attached. Confirm the cancellation to save it.");
  const [months, setMonths] = useState("");
  const result = item.received - (Number(charge) || 0);
  const detailsFilled = Boolean(date && reason.trim() && (months || !paise(result)));
  return (
    <Form
      title={`Cancel booking: ${item.name}, ${item.where}`}
      note="The plot becomes Available again and the payments stay on record. A cancellation cannot be undone."
      submit="Confirm cancellation"
      onClose={onClose}
      onSubmit={() => send(item.record.id, "cancel", { date, charge, reason, application: photo.proof, months }, "Booking cancelled. The plot is available again.")}
    >
      <label className="plot-field"><span>Cancellation date</span>
        <input type="date" value={date} max={today()} onChange={(event) => setDate(event.target.value)} required /></label>
      <label className="plot-field"><span>Deduction / cancellation charge (₹)</span>
        <input type="number" min="0" step="0.01" value={charge} placeholder="0" onChange={(event) => setCharge(event.target.value)} /></label>
      <label className="plot-field cancel-wide"><span>Reason</span>
        <input value={reason} maxLength="300" onChange={(event) => setReason(event.target.value)} required /></label>
      <p className="cancel-result">
        Buyer has paid <b>{rupees(item.received)}</b>. Deduction <b>{rupees(Number(charge) || 0)}</b>.{" "}
        {result > 0 ? <>To <b>refund to buyer: {rupees(result)}</b></> : result < 0 ? <>To <b>collect from buyer: {rupees(-result)}</b></> : <b>Nothing to pay or collect.</b>}
      </p>
      {paise(result) !== 0 && <MonthsField amount={Math.abs(result)} start={date} refund={result > 0} months={months} onChange={setMonths} />}
      {/* Asked last: it opens once everything above is filled. */}
      {!detailsFilled && <p className="hint cancel-wide">Fill the date, reason{paise(result) ? " and EMI months" : ""} to add the application photo.</p>}
      <ApplicationPhoto photo={photo} hidden={!detailsFilled} />
    </Form>
  );
}

export function SettleForm({ item, onClose }) {
  const { left, next, rows } = settlementOf(item.record.cancellation);
  const refund = left > 0;
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState(String(next?.left ?? Math.abs(left)));
  const [mode, setMode] = useState("Cash");
  const [reference, setReference] = useState("");
  return (
    <Form
      title={`${refund ? "Refund to" : "Payment from"} ${item.name}, ${item.where}`}
      note={`${next ? `EMI ${next.number} of ${rows.length}, due ${showDate(next.due)}: ${rupees(next.left)}. ` : ""}Total pending ${rupees(Math.abs(left))}. A part or extra payment can be entered too.`}
      submit={refund ? "Save refund" : "Save payment"}
      onClose={onClose}
      onSubmit={() => send(item.record.id, "settlement", { date, amount, mode, reference }, refund ? "Refund saved." : "Payment saved.")}
    >
      <label className="plot-field"><span>Date</span>
        <input type="date" value={date} min={item.record.cancellation.date} max={today()} onChange={(event) => setDate(event.target.value)} required /></label>
      <label className="plot-field"><span>Amount (₹)</span>
        <input type="number" min="0.01" max={Math.abs(left)} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required /></label>
      <label className="plot-field"><span>Mode</span>
        <select value={mode} onChange={(event) => setMode(event.target.value)}>{modes.map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="plot-field"><span>Transaction / UTR / cheque no.</span>
        <input value={reference} maxLength="80" onChange={(event) => setReference(event.target.value)} required={mode !== "Cash"} /></label>
    </Form>
  );
}
