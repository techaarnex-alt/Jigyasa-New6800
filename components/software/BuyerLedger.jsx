// Buyers > Buyer Ledger: what each buyer has paid for each plot, and what is left.
// Read from Registration and Plot Management, so nothing is entered twice.
import { PagedTable } from "./Paged.jsx";
import { state } from "./state.js";
import { NumberCard } from "./NumberCard.jsx";
import { showDate } from "./cellValue.jsx";
import { useState } from "react";
import { bookings } from "./LinkedData.jsx";
import { emiSchedule, rupees } from "./emi.js";
import { printStatement } from "./statement.js";
import { CancellationPage } from "./CancellationPage.jsx";

const num = (value) => Number(String(value ?? "").replace(/[^\d.-]/g, "")) || 0;
const today = () => new Date().toLocaleDateString("en-CA");
export { showDate };

// Money received after the booking amount is set against the oldest instalments first.
export function position(item) {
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

export const Badge = ({ text }) => <span className={"ledger-badge " + text.toLowerCase().replace(/\s+/g, "-")}>{text}</span>;

export function Table({ title, note, columns, rows, empty, action }) {
  return (
    <section className="panel linked-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {note ? <div className="hint">{note}</div> : null}
        </div>
        {action}
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table stack-table">
            <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>{row.map((value, cell) => <td key={cell} data-label={columns[cell]}>{value === "" || value == null ? "—" : value}</td>)}</tr>
              ))}
              {!rows.length && <tr><td colSpan={columns.length} className="empty">{empty}</td></tr>}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

export const buyerKey = (item) => item.data.customerId || item.mobile || item.record.id;

export function BuyerPicker({ items, value, onChange, includeCancellation = false }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(null);
  const buyers = [...new Map(items.map((item) => [item.key, item])).values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const findMatches = (text) => {
    const terms = text.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return terms.length ? items.filter((item) => {
      const details = [item.name, item.mobile, item.data.customerId, item.data.project, item.data.block, item.data.plotNumber, item.where].join(" ").toLowerCase();
      return terms.every((term) => details.includes(term));
    }) : [];
  };
  const results = search === null ? [] : findMatches(search);
  const selectBuyer = (key) => {
    setQuery("");
    setSearch(null);
    onChange(key);
  };
  return (
    <div className="buyer-picker">
    <div className="buyer-picker-controls">
    <label className="plot-field account-pick">
      <span>Buyer</span>
      <select value={value} onChange={(event) => selectBuyer(event.target.value)}>
        <option value="">All buyers</option>
        {includeCancellation && <option value="cancellation">Cancellation</option>}
        {buyers.map((item) => (
          <option key={item.key} value={item.key}>{[item.name, item.mobile, item.data.customerId].filter(Boolean).join(" / ")}</option>
        ))}
      </select>
    </label>
    {value !== "cancellation" && <form className="buyer-search" role="search" onSubmit={(event) => {
      event.preventDefault();
      setSearch(query.trim());
      const matches = findMatches(query);
      const keys = [...new Set(matches.map((item) => item.key))];
      if (keys.length === 1) onChange(keys[0]);
    }}>
      <label className="plot-field">
        <span>Search buyer</span>
        <input type="search" value={query} onChange={(event) => {
          setQuery(event.target.value);
          setSearch(null);
        }} placeholder="Name, mobile, customer ID or plot" />
      </label>
      <button className="btn btn-gold" type="submit">Search</button>
      {search !== null && <button className="btn btn-outline" type="button" onClick={() => selectBuyer("")}>Clear</button>}
    </form>}
    </div>
    {search !== null && <div className="buyer-search-results">
      <p className="hint" role="status">{!search ? "Enter a name, mobile, customer ID or plot to search." : results.length ? `${results.length} matching booking${results.length === 1 ? "" : "s"}. Select View details for payment and EMI details.` : "No matching buyers found. Try a different name, mobile, customer ID or plot."}</p>
      {results.length > 0 && <ul>
        {results.map((item) => <li key={item.record.id}>
          <div><strong>{item.name}</strong>
            <div className="hint">{[item.mobile, item.data.customerId].filter(Boolean).join(" / ")}</div>
            <div>{item.where}</div>
            <div className="hint">{item.record.cancellation ? "Cancelled booking" : "Active booking"} · Booking date: {showDate(item.date)}</div>
          </div>
          <button type="button" className="btn btn-outline btn-small" onClick={() => selectBuyer(item.key)}>View details</button>
        </li>)}
      </ul>}
    </div>}
    </div>
  );
}

export function BuyerLedger() {
  const all = bookings().map((item) => ({ ...position(item), key: buyerKey(item) }));
  // Opened from a buyer elsewhere, the ledger starts on that buyer.
  const [buyer, setBuyer] = useState(() => all.find((item) => item.record.id === state.selectedId)?.key || "");

  const shown = buyer ? all.filter((item) => item.key === buyer) : all;
  const sum = (field) => shown.reduce((total, item) => total + item[field], 0);

  return (
    <div className="buyer-ledger">
      <BuyerPicker items={all} value={buyer} onChange={setBuyer} includeCancellation />
      {buyer === "cancellation" ? <CancellationPage /> : <>
      <section className="dashboard-grid account-cards">
        {[
          ["Plot value", "total", `${shown.length} plot booking${shown.length === 1 ? "" : "s"}`],
          ["Received", "received", "Payment recorded so far"],
          ["Balance", "balance", "Still to come"],
          ["Overdue", "overdue", "EMI past its date"],
        ].map(([label, field, note]) => (
          <NumberCard key={label} label={label} value={rupees(sum(field))} note={note}
            items={shown.filter((item) => item[field] > 0).map((item) => ({
              key: item.record.id, title: item.name, info: [item.where, item.mobile], value: rupees(item[field]),
              open: item.key === buyer ? null : () => setBuyer(item.key),
            }))} />
        ))}
      </section>
      <Table
        title="Payments by buyer and plot"
        action={buyer && shown.length ? (
          <button type="button" className="btn btn-gold btn-small" onClick={() => printStatement(shown.map((item) => item.record))}>
            {shown.length > 1 ? "Print statement (all plots)" : "Print statement"}
          </button>
        ) : null}
        note={buyer ? "" : "Click a buyer’s name to see the payment details."}
        columns={["Buyer", "Plot", "Booking date", "Plot value", "Received", "Balance", "Status", "Next EMI date", "Amount to pay", "Statement"]}
        rows={shown.map((item) => [
          <button type="button" className="ledger-name" onClick={() => setBuyer(item.key)}>{item.name}</button>,
          item.where,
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
          <button type="button" className="btn btn-outline btn-small" onClick={() => printStatement([item.record])}>Print</button>,
        ])}
        empty="No bookings yet. A booking saved in Registration appears here."
      />
      {buyer && (
        <Table
          title="Payments received"
          columns={["Project", "Block", "Plot", "Payment", "Date", "Amount", "Mode", "Reference"]}
          rows={shown.flatMap((item) => {
            const data = item.data;
            const payments = item.record.payments || [];
            const other = Math.round((item.paidAfterBooking - payments.reduce((total, payment) => total + num(payment.amount), 0)) * 100) / 100;
            const reference = data.upiTransactionId || data.bankUtr || data.chequeNumber || "";
            return [
              ...(item.booked > 0 ? [[data.project, data.block, data.plotNumber, "Booking amount", showDate(item.date), rupees(item.booked), data.paymentMode, reference]] : []),
              ...payments.map((payment) => [data.project, data.block, data.plotNumber, `Receipt ${payment.receiptNo}`, showDate(payment.date), rupees(payment.amount), payment.mode, payment.reference]),
              ...(other > 0 ? [[data.project, data.block, data.plotNumber, "Other payments after booking (total)", "", rupees(other), "", ""]] : []),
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
      </>}
    </div>
  );
}
