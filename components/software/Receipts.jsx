// Registration > Receipt: the payments of one booking, with a printed receipt for each.
import { useRef, useState } from "react";
import { api, showNotice } from "./session.js";
import { state } from "./state.js";
import { isAdmin } from "./navigation.js";
import { renderApp } from "./screens.jsx";
import { rupees } from "./emi.js";
import { bookingPayments, printReceipt } from "./receipt.js";

const today = () => new Date().toLocaleDateString("en-CA");
const showDate = (iso) => String(iso || "").split("-").reverse().join("-");
const modes = ["Cash", "UPI", "Cheque", "RTGS/NEFT"];

async function send(id, action, body = {}) {
  const result = await api(`/api/bookings/${encodeURIComponent(id)}/${action}`, { method: "POST", body: JSON.stringify(body) });
  for (const record of [result.record, result.plotRecord].filter(Boolean)) {
    const index = state.records.findIndex((item) => item.id === record.id);
    if (index >= 0) state.records[index] = record;
  }
  return result;
}

// The window is opened by the click itself, otherwise the browser blocks it.
async function withWindow(work) {
  const popup = window.open("", "_blank", "width=900,height=900");
  if (!popup) return showNotice("Your browser blocked the receipt window. Please allow pop-ups and try again.", "error");
  try {
    await work(popup);
  } catch (error) {
    popup.close();
    showNotice(error.message, "error");
  }
}

function PaymentForm({ record, balance }) {
  const [form, setForm] = useState({ date: today(), amount: "", mode: "Cash", reference: "", bank: "" });
  const [busy, setBusy] = useState(false);
  const field = (name) => ({ value: form[name], onChange: (event) => setForm({ ...form, [name]: event.target.value }) });
  const viaBank = form.mode !== "Cash";
  return (
    <form
      className="cancel-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        await withWindow(async (popup) => {
          const { record: saved, paymentId } = await send(record.id, "payment", form);
          printReceipt(saved, paymentId, popup);
          renderApp();
          showNotice("Payment saved.");
        });
        setBusy(false);
      }}
    >
      <label className="plot-field"><span>Payment date</span><input type="date" max={today()} required {...field("date")} /></label>
      <label className="plot-field"><span>Amount received (₹)</span><input type="number" min="0.01" max={balance || undefined} step="0.01" required {...field("amount")} /></label>
      <label className="plot-field"><span>Payment mode</span><select {...field("mode")}>{modes.map((mode) => <option key={mode}>{mode}</option>)}</select></label>
      {viaBank && <label className="plot-field"><span>Cheque / NEFT / UTR no.</span><input maxLength="80" required {...field("reference")} /></label>}
      {viaBank && <label className="plot-field"><span>Bank name</span><input maxLength="80" {...field("bank")} /></label>}
      <div className="cancel-actions"><button type="submit" className="btn btn-gold" disabled={busy}>Save and print receipt</button></div>
    </form>
  );
}

export function ReceiptButton({ record }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const { rows, received, total, balance, earlier } = bookingPayments(record);
  const show = () => {
    setOpen(true);
    dialog.current.showModal();
  };
  const print = (row) => withWindow(async (popup) => {
    const saved = row.receiptNo ? record : (await send(record.id, "booking-receipt")).record;
    printReceipt(saved, row.id, popup);
    if (saved !== record) renderApp();
  });
  const remove = async (row) => {
    if (!window.confirm(`Remove the payment of ${rupees(row.amount)}? The buyer’s balance goes up again.`)) return;
    try {
      await send(record.id, "remove-payment", { paymentId: row.id });
      renderApp();
      showNotice("Payment removed.");
    } catch (error) {
      showNotice(error.message, "error");
    }
  };
  return (
    <>
      <button type="button" className="btn btn-soft btn-small" onClick={show}>Receipt</button>
      <dialog ref={dialog} className="upi-proof-dialog receipt-dialog" onClose={() => setOpen(false)}>
        {open && (
          <>
            <div className="receipt-dialog-head">
              <h2>Payments: {record.title}</h2>
              <button type="button" className="btn btn-outline btn-small" onClick={() => dialog.current.close()}>Close</button>
            </div>
            <p className="cancel-result">Plot value <b>{total ? rupees(total) : "not set"}</b>. Paid <b>{rupees(received)}</b>. Balance <b>{rupees(balance)}</b>.</p>
            <div className="plot-table-wrap">
              <table className="plot-table">
                <thead><tr>{["Receipt no.", "Payment", "Date", "Amount", "Mode", "Action"].map((name) => <th key={name}>{name}</th>)}</tr></thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.id || "booking"}>
                      <td>{row.receiptNo || "—"}</td><td>{row.id ? "Payment" : "Booking amount"}</td><td>{showDate(row.date)}</td><td>{rupees(row.amount)}</td><td>{row.mode}</td>
                      <td>
                        <div className="ledger-actions">
                          <button type="button" className="btn btn-gold btn-small" onClick={() => print(row)}>Print</button>
                          {row.id && index === rows.length - 1 && isAdmin() && !record.cancellation && (
                            <button type="button" className="btn btn-outline btn-small ledger-cancel" onClick={() => remove(row)}>Remove</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={6} className="empty">No payment recorded yet.</td></tr>}
                </tbody>
              </table>
            </div>
            {earlier > 0 && <p className="hint">{rupees(earlier)} of the paid amount was entered without separate payment details, so it has no receipt of its own.</p>}
            {!record.cancellation && (balance > 0 || !total) && (
              <>
                <h3>Add a payment</h3>
                <PaymentForm record={record} balance={balance} />
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
