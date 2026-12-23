// Buyers > Buyer Ledger: what each buyer has paid for each plot, and what is left.
// Read from Registration and Plot Management, so nothing is entered twice.
import { useState } from "react";
import { bookings } from "./LinkedData.jsx";
import { emiSchedule, rupees } from "./emi.js";
import { CancelForm, SettleForm, settlementOf, undoCancel } from "./Cancellation.jsx";

const num = (value) => Number(String(value ?? "").replace(/[^\d.-]/g, "")) || 0;
const today = () => new Date().toLocaleDateString("en-CA");
const showDate = (iso) => (iso ? iso.split("-").reverse().join("-") : "");

// Money received after the booking amount is set against the oldest instalments first.
function position(item) {
  const plan = item.data.paymentPlan === "Installments" ? emiSchedule(item.data) : null;
  const status = !item.total ? "Price not set" : item.balance <= 0 ? "Cleared" : "Due";
  const booked = Math.min(num(item.data.bookingAmount), item.received);
  const paidAfterBooking = item.received - booked;
  let expected = 0;
  let overdue = 0;
  let next = null;
  const rows = (plan?.rows || []).map((row) => {
    const before = expected;
    expected += row.amount;
    const paid = status === "Cleared" ? row.amount : Math.min(Math.max(paidAfterBooking - before, 0), row.amount);
    const left = Math.round((row.amount - paid) * 100) / 100;
    const late = left > 0 && row.due < today();
    if (late) overdue += left;
    if (left > 0 && !next) next = { ...row, left };
    return { ...row, paid, left, state: left <= 0 ? "Paid" : late ? "Overdue" : paid > 0 ? "Part paid" : "Upcoming" };
  });
  // To pay now: everything overdue, otherwise the next unpaid instalment.
  const toPay = status !== "Due" ? 0 : Math.min(overdue || next?.left || item.balance, item.balance);
  return { ...item, plan, rows, status, booked, paidAfterBooking, overdue: Math.min(overdue, item.balance), nextDate: status === "Due" ? next?.due || "" : "", toPay };
}

const Badge = ({ text }) => <span className={"ledger-badge " + text.toLowerCase().replace(/\s+/g, "-")}>{text}</span>;

function Table({ title, note, columns, rows, empty }) {
  return (
    <section className="panel linked-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {note ? <div className="hint">{note}</div> : null}
        </div>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <table className="plot-table">
            <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>{row.map((value, cell) => <td key={cell}>{value === "" || value == null ? "—" : value}</td>)}</tr>
              ))}
              {!rows.length && <tr><td colSpan={columns.length} className="empty">{empty}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function BuyerLedger() {
  const [buyer, setBuyer] = useState("");
  const [open, setOpen] = useState(null); // { type: "cancel" | "settle", id }

  const all = bookings().map((item) => ({
    ...position(item),
    key: item.data.customerId || item.mobile || item.record.id,
  }));
  const cancelled = bookings({ cancelled: true }).map((item) => ({
    ...item,
    key: item.data.customerId || item.mobile || item.record.id,
  }));
  const buyers = [...new Map([...all, ...cancelled].map((item) => [item.key, item])).values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const shown = buyer ? all.filter((item) => item.key === buyer) : all;
  const shownCancelled = buyer ? cancelled.filter((item) => item.key === buyer) : cancelled;
  const chosen = open && (open.type === "cancel" ? all : cancelled).find((item) => item.record.id === open.id);
  const sum = (field) => shown.reduce((total, item) => total + item[field], 0);

  return (
    <div className="buyer-ledger">
      <label className="plot-field account-pick">
        <span>Buyer</span>
        <select value={buyer} onChange={(event) => setBuyer(event.target.value)}>
          <option value="">All buyers</option>
          {buyers.map((item) => (
            <option key={item.key} value={item.key}>{[item.name, item.mobile, item.data.customerId].filter(Boolean).join(" / ")}</option>
          ))}
        </select>
      </label>
      <section className="dashboard-grid account-cards">
        {[
          ["Plot value", rupees(sum("total")), `${shown.length} plot booking${shown.length === 1 ? "" : "s"}`],
          ["Received", rupees(sum("received")), "Payment recorded so far"],
          ["Balance", rupees(sum("balance")), "Still to come"],
          ["Overdue", rupees(sum("overdue")), "EMI past its date"],
        ].map(([label, value, note]) => (
          <article className="metric" key={label}>
            <div className="metric-label">{label}</div>
            <div className="metric-number">{value}</div>
            <div className="metric-note">{note}</div>
          </article>
        ))}
      </section>
      {chosen && open.type === "cancel" && <CancelForm key={open.id} item={chosen} onClose={() => setOpen(null)} />}
      {chosen && open.type === "settle" && settlementOf(chosen.record.cancellation).left !== 0 && (
        <SettleForm key={open.id} item={chosen} onClose={() => setOpen(null)} />
      )}
      <Table
        title="Payments by buyer and plot"
        note={buyer ? "" : "Click a buyer’s name to see the payment details."}
        columns={["Buyer", "Project", "Block", "Plot", "Booking date", "Plot value", "Received", "Balance", "Status", "Next EMI date", "Amount to pay", "Action"]}
        rows={shown.map((item) => [
          <button type="button" className="ledger-name" onClick={() => setBuyer(item.key)}>{item.name}</button>,
          item.data.project,
          item.data.block,
          item.data.plotNumber,
          showDate(item.date),
          item.total ? rupees(item.total) : "",
          rupees(item.received),
          item.total ? rupees(item.balance) : "",
          <>
            <Badge text={item.status} />
            {item.overdue > 0 ? <div className="ledger-late">{rupees(item.overdue)} overdue</div> : null}
          </>,
          showDate(item.nextDate),
          item.toPay ? rupees(item.toPay) : "",
          <button type="button" className="btn btn-outline btn-small ledger-cancel" onClick={() => setOpen({ type: "cancel", id: item.record.id })}>Cancel</button>,
        ])}
        empty="No bookings yet. A booking saved in Registration appears here."
      />
      {shownCancelled.length > 0 && (
        <Table
          title="Cancelled bookings"
          note="Refund to the buyer, or money still to be collected, after the deduction."
          columns={["Buyer", "Project", "Block", "Plot", "Cancelled on", "Paid", "Deduction", "Refund / collect", "Done", "Pending", "Status", "Action"]}
          rows={shownCancelled.map((item) => {
            const cancellation = item.record.cancellation;
            const money = settlementOf(cancellation);
            return [
              <span title={cancellation.reason}>{item.name}</span>,
              item.data.project,
              item.data.block,
              item.data.plotNumber,
              showDate(cancellation.date),
              rupees(cancellation.paid),
              rupees(cancellation.charge),
              money.due > 0 ? `Refund ${rupees(money.due)}` : money.due < 0 ? `Collect ${rupees(-money.due)}` : rupees(0),
              rupees(money.done),
              rupees(Math.abs(money.left)),
              <Badge text={money.status} />,
              <div className="ledger-actions">
                {money.left !== 0 && (
                  <button type="button" className="btn btn-gold btn-small" onClick={() => setOpen({ type: "settle", id: item.record.id })}>
                    {money.left > 0 ? "Add refund" : "Add payment"}
                  </button>
                )}
                {!cancellation.settlements.length && (
                  <button type="button" className="btn btn-outline btn-small" onClick={() => undoCancel(item)}>Undo</button>
                )}
              </div>,
            ];
          })}
          empty=""
        />
      )}
      {buyer && shownCancelled.some((item) => item.record.cancellation.settlements.length) && (
        <Table
          title="Refunds and receipts after cancellation"
          columns={["Plot", "Type", "Date", "Amount", "Mode", "Reference", "Entered by"]}
          rows={shownCancelled.flatMap((item) => item.record.cancellation.settlements.map((entry) => [
            item.where, entry.type === "refund" ? "Refund to buyer" : "Received from buyer", showDate(entry.date), rupees(entry.amount), entry.mode, entry.reference, entry.by,
          ]))}
          empty=""
        />
      )}
      {buyer && (
        <Table
          title="Payments received"
          columns={["Project", "Block", "Plot", "Payment", "Date", "Amount", "Mode", "Reference"]}
          rows={shown.flatMap((item) => {
            const data = item.data;
            const reference = data.upiTransactionId || data.bankUtr || data.chequeNumber || "";
            return [
              ...(item.booked > 0 ? [[data.project, data.block, data.plotNumber, "Booking amount", showDate(item.date), rupees(item.booked), data.paymentMode, reference]] : []),
              ...(item.paidAfterBooking > 0 ? [[data.project, data.block, data.plotNumber, "Paid after booking (total)", "", rupees(item.paidAfterBooking), "", ""]] : []),
            ];
          })}
          empty="No payment recorded yet."
        />
      )}
      {buyer && shown.filter((item) => item.plan).map((item) => (
        <Table
          key={item.record.id}
          title={`EMI schedule: ${item.where}`}
          note={`${rupees(item.plan.monthly)} a month for ${item.plan.months} months`}
          columns={["No.", "Due date", "EMI", "Paid", "Left", "Status"]}
          rows={item.rows.map((row) => [row.number, showDate(row.due), rupees(row.amount), rupees(row.paid), rupees(row.left), <Badge text={row.state} />])}
          empty="No instalments."
        />
      ))}
    </div>
  );
}
