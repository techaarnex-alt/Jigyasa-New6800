// Buyers > Buyer Ledger: cancel a booking, then record each refund or receipt.
import { useState } from "react";
import { state } from "./state.js";
import { api, showNotice } from "./session.js";
import { renderApp } from "./screens.jsx";
import { rupees } from "./emi.js";

const today = () => new Date().toLocaleDateString("en-CA");
const modes = ["Cash", "UPI", "Cheque", "RTGS/NEFT"];
const paise = (value) => Math.round((Number(value) || 0) * 100);

// Positive: still to be refunded. Negative: still to be collected from the buyer.
export function settlementOf(cancellation) {
  const due = paise(cancellation.paid) - paise(cancellation.charge);
  const done = cancellation.settlements.reduce((sum, item) => sum + paise(item.amount), 0);
  const left = due >= 0 ? due - done : due + done;
  return {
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

export const undoCancel = (item) => {
  if (!window.confirm(`Undo the cancellation of ${item.where} for ${item.name}?`)) return;
  send(item.record.id, "undo-cancel", {}, "Booking restored.").catch((error) => showNotice(error.message, "error"));
};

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

export function CancelForm({ item, onClose }) {
  const [date, setDate] = useState(today());
  const [charge, setCharge] = useState("");
  const [reason, setReason] = useState("");
  const result = item.received - (Number(charge) || 0);
  return (
    <Form
      title={`Cancel booking: ${item.name}, ${item.where}`}
      note="The plot becomes Available again. The booking and its payments stay on record."
      submit="Confirm cancellation"
      onClose={onClose}
      onSubmit={() => send(item.record.id, "cancel", { date, charge, reason }, "Booking cancelled. The plot is available again.")}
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
    </Form>
  );
}

export function SettleForm({ item, onClose }) {
  const { left } = settlementOf(item.record.cancellation);
  const refund = left > 0;
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState(String(Math.abs(left)));
  const [mode, setMode] = useState("Cash");
  const [reference, setReference] = useState("");
  return (
    <Form
      title={`${refund ? "Refund to" : "Payment from"} ${item.name}, ${item.where}`}
      note={`${rupees(Math.abs(left))} pending. A part payment can be entered too.`}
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
