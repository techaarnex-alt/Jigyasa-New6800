// Shows, inside a section, the data that other sections have saved for it.
// Nothing is copied: every row is read from the original record, so edits and
// deletions there show up here on their own.
import { useUpdates } from "./liveSignals.js";
import { PagedTable } from "./Paged.jsx";
import { bookingTotal } from "../../features/erp-core/booking-price.js";
import { cellValue } from "./cellValue.jsx";
import { useEffect, useState } from "react";
import { state } from "./state.js";
import { api, showNotice } from "./session.js";
import { isAdmin } from "./navigation.js";
import { registrationData } from "./Registration.jsx";
import { plotData } from "./Plots.jsx";
import { emiSchedule, rupees } from "./emi.js";
import { renderApp } from "./screens.jsx";

const num = (value) => Number(String(value ?? "").replace(/[^\d.-]/g, "")) || 0;
const parse = (record, prefix) => {
  try {
    return String(record.notes || "").startsWith(prefix)
      ? JSON.parse(record.notes.slice(prefix.length)) || {}
      : {};
  } catch {
    return {};
  }
};
const of = (module) => state.records.filter((record) => record.module === module);
const day = (record, value) => String(value || record.createdAt || "").slice(0, 10);
const today = () => new Date().toLocaleDateString("en-CA");

// Cancelled bookings are left out unless asked for.
function bookings({ cancelled = false } = {}) {
  const plots = of("plot-management").map(plotData);
  return of("registration")
    .filter((record) => Boolean(record.cancellation) === cancelled)
    .map((record) => {
      const data = registrationData(record);
      const plot = record.cancellation
        ? { saleValue: record.cancellation.total, bookingAmount: record.cancellation.paid }
        : plots.find(
          (item) =>
            item.project === data.project &&
            item.block === data.block &&
            String(item.number) === String(data.plotNumber),
        ) || {};
      const total = num(record.cancellation ? plot.saleValue : bookingTotal(data, plot.saleValue || data.basicPrice));
      let received = num(plot.bookingAmount || data.bookingAmount);
      if (/^fully paid$/i.test(String(plot.paymentStatus || "").trim())) received = total;
      return {
        record,
        data,
        name: data.name || record.title,
        mobile: data.mobile || record.contact || "",
        where: [data.project, data.block && `Block ${data.block}`, data.plotNumber && `Plot ${data.plotNumber}`]
          .filter(Boolean)
          .join(" / "),
        date: day(record, data.bookingDate),
        total,
        received,
        balance: Math.max(total - received, 0),
      };
    });
}

// Every payment saved outside the Daybook and Expenses sections.
function moneyRows(commission) {
  const rows = [];
  const add = (source, date, party, moneyIn, moneyOut, mode, reference, bookingId = "", account = "") => {
    if (moneyIn || moneyOut)
      rows.push({ source, date, party, in: moneyIn, out: moneyOut, mode: mode || "", reference: reference || "", bookingId, account });
  };
  // Later payments entered in Registration > Receipt.
  const addPayments = ({ record, name, where }) => {
    for (const payment of record.payments || [])
      add("Plot payment", payment.date, name, num(payment.amount), 0, payment.mode, payment.reference || where, record.id);
    return (record.payments || []).reduce((sum, payment) => sum + num(payment.amount), 0);
  };
  for (const item of bookings()) {
    add("Plot booking", item.date, item.name, num(item.data.bookingAmount), 0, item.data.paymentMode, item.where, item.record.id);
    addPayments(item);
  }
  for (const item of bookings({ cancelled: true })) {
    const cancellation = item.record.cancellation;
    const booked = Math.min(num(item.data.bookingAmount), item.received);
    add("Plot booking", item.date, item.name, booked, 0, item.data.paymentMode, item.where, item.record.id);
    add("Plot booking · later payments", cancellation.date, item.name, item.received - booked - addPayments(item), 0, "", item.where, item.record.id);
    for (const entry of cancellation.settlements) {
      const refund = entry.type === "refund";
      add(refund ? "Cancellation refund" : "Cancellation charge", entry.date, item.name,
        refund ? 0 : num(entry.amount), refund ? num(entry.amount) : 0, entry.mode, entry.reference || item.where, item.record.id);
    }
  }
  for (const record of of("investor-fund-ledger")) {
    const data = parse(record, "OPERATIONS:");
    const received = record.status === "Funds received";
    const investor = state.records.find((item) => item.id === record.reference);
    add(`Investment ledger · ${record.status}`, day(record, data.date), investor?.title || record.title,
      received ? num(record.amount) : 0, received ? 0 : num(record.amount), "", data.receipt);
  }
  for (const record of of("investor")) {
    const data = parse(record, "INVESTOR_PROFILE:");
    // All investor money is money in. "Payment taken" is the amount received, so it
    // replaces the total investment here instead of being counted on top of it.
    const taken = num(data.paymentAmount);
    add(taken ? "Investor · payment taken" : "Investor · investment", day(record, taken ? data.paymentDate : ""),
      record.title, taken || num(data.investmentAmount), 0, "", data.utrNumber);
  }
  for (const record of of("hr")) {
    const data = parse(record, "HR_EMPLOYEE:");
    if (data.entity === "ledger")
      add(`Employee · ${data.paymentType || "payment"}`, day(record, data.date), record.title, 0, num(data.amount), "", data.description);
  }
  for (const record of of("kisan")) {
    const data = parse(record, "KISAN_MANAGEMENT:");
    if (data.entity !== "ledger") continue;
    const receipt = data.direction === "Receipt";
    add(`Kisan · ${data.direction}`, day(record, data.date), record.title,
      receipt ? num(data.amount) : 0, receipt ? 0 : num(data.amount), data.mode, data.description);
  }
  for (const [module, label] of [["driver-ledger", "Driver"], ["vehicle-ledger", "Vehicle"]])
    for (const record of of(module)) {
      const data = parse(record, "OPERATIONS:");
      const linked = state.records.find((item) => item.id === record.reference);
      add(`${label} · ${record.status}`, day(record, data.date), linked?.title || record.title, 0, num(record.amount), "", data.receipt);
    }
  for (const record of of("franchise-partner-transactions")) {
    const data = parse(record, "PARTNER_TRANSACTION::");
    add("Partner brokerage", day(record, data.date), record.contact, 0, num(record.amount), data.mode, record.reference);
  }
  for (const payment of commission?.payments || []) {
    const agent = commission.agents.find((item) => item.id === payment.agentId);
    const value = (payment.netAmount ?? payment.amount) / 100;
    add(value < 0 ? "Commission reversal" : "Partner commission", String(payment.date).slice(0, 10),
      agent?.name || payment.agentId, value < 0 ? -value : 0, value > 0 ? value : 0, payment.method, payment.reference || payment.id, "", payment.cashAccount);
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

function Panel({ title, note, columns, rows, empty }) {
  return (
    <section className="panel linked-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <div className="hint">{note}</div>
        </div>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table stack-table">
            <thead>
              <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>{row.map((value, cell) => <td key={cell} data-label={columns[cell]}>{value === "" || value == null ? "—" : cellValue(value)}</td>)}</tr>
              ))}
              {!rows.length && (
                <tr><td colSpan={columns.length} className="empty">{empty}</td></tr>
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

const ledgerModes = {
  "cash-ledger": /cash/i,
  "bank-ledger": /bank|upi|rtgs|neft|imps/i,
  "cheque-ledger": /cheque/i,
  "both-ledger": /cash|bank|upi|rtgs|neft|imps|cheque/i,
};

function Money({ mode }) {
  const [commission, setCommission] = useState(null);
  const update = useUpdates();
  useEffect(() => {
    if (!isAdmin()) return;
    api("/api/sales-commission", {}, { redirectOnUnauthorized: false }).then(setCommission, () => {});
  }, [update]);
  const found = moneyRows(commission).filter((row) => !mode || mode.test(row.mode));
  const sum = (key) => rupees(found.reduce((total, row) => total + row[key], 0));
  return (
    <Panel
      title="Payments saved in other sections"
      note={`Money in ${sum("in")} · Money out ${sum("out")}. Added automatically; edit them in their own section and do not enter them again here.`}
      columns={["Date", "From section", "Name", "Money in", "Money out", "Mode", "Ledger", "Reference"]}
      rows={found.map((row) => [row.date, row.source, row.party, row.in ? rupees(row.in) : "", row.out ? rupees(row.out) : "", row.mode, row.account, row.reference])}
      empty="No payments saved in other sections."
    />
  );
}

async function createRegistry(item) {
  try {
    const { record } = await api("/api/records", {
      method: "POST",
      body: JSON.stringify({
        module: "registry",
        title: item.name,
        contact: item.mobile,
        reference: item.where,
        amount: item.total ? `₹${item.total}` : "",
        status: "Documents pending",
        notes: `Created from booking ${item.data.customerId || item.record.id}.`,
      }),
    });
    state.records.unshift(record);
    renderApp();
    showNotice("Registry file created.");
  } catch (error) {
    showNotice(error.message, "error");
  }
}

function Linked({ module }) {
  if (module === "accounts") return <Money />;
  if (module === "daybook") {
    if (state.daybookView === "today-entry") return <Money />;
    return ledgerModes[state.daybookView] ? <Money key={state.daybookView} mode={ledgerModes[state.daybookView]} /> : null;
  }
  if (module === "customer-management") {
    const buyers = new Map();
    for (const item of bookings()) {
      const key = item.data.customerId || item.mobile || item.record.id;
      const buyer = buyers.get(key) || { ...item, plots: [], total: 0, received: 0, balance: 0 };
      buyer.plots.push(item.where);
      for (const field of ["total", "received", "balance"]) buyer[field] += item[field];
      buyers.set(key, buyer);
    }
    return (
      <Panel title="Buyers from bookings" note="Every buyer who has a booking in Registration."
        columns={["Customer ID", "Name", "Mobile", "Plots", "Plot value", "Received", "Balance"]}
        rows={[...buyers.values()].map((b) => [b.data.customerId, b.name, b.mobile, b.plots.join("; "), rupees(b.total), rupees(b.received), rupees(b.balance)])}
        empty="No bookings yet." />
    );
  }
  if (module === "registry") {
    const files = of("registry");
    return (
      <Panel title="Booked plots and their registry file" note="Create a registry file for a booking in one click."
        columns={["Buyer", "Mobile", "Plot", "Booking date", "Registry file"]}
        rows={bookings().map((item) => {
          const file = files.find((record) => record.reference === item.where || (item.mobile && record.contact === item.mobile && record.reference.includes(String(item.data.plotNumber))));
          return [item.name, item.mobile, item.where, item.date,
            file ? file.status : <button type="button" className="btn btn-gold btn-small" onClick={(event) => { event.currentTarget.disabled = true; createRegistry(item); }}>Create registry file</button>];
        })}
        empty="No bookings yet." />
    );
  }
  if (module === "pending-balance-report") {
    const now = today();
    return (
      <Panel title="Balance pending on bookings" note="Plot value minus the recorded payment. EMI columns follow the booking’s EMI plan."
        columns={["Buyer", "Mobile", "Plot", "Plot value", "Received", "Balance", "Monthly EMI", "Next EMI date"]}
        rows={bookings().filter((item) => item.balance > 0).map((item) => {
          const plan = item.data.paymentPlan === "Installments" ? emiSchedule(item.data) : null;
          const next = plan?.rows.find((row) => row.due >= now);
          return [item.name, item.mobile, item.where, rupees(item.total), rupees(item.received), rupees(item.balance),
            plan ? rupees(plan.monthly) : "", next ? next.due : plan ? "Plan period over" : ""];
        })}
        empty="No pending balance on any booking." />
    );
  }
  if (module === "project-status") {
    const buyers = bookings();
    return (
      <Panel title="Live plot booking status" note="From Plot Management and Registration."
        columns={["Project", "Block", "Plot", "Status", "Buyer"]}
        rows={of("plot-management").map((record) => [record, plotData(record)])
          .filter(([, plot]) => plot.entity === "plot")
          .map(([record, plot]) => {
            const booking = buyers.find((item) => item.data.project === plot.project && item.data.block === plot.block && String(item.data.plotNumber) === String(plot.number));
            return [plot.project, plot.block, plot.number, plot.status || record.status, booking?.name || plot.buyerName];
          })}
        empty="Add plots in Plot Management to see them here." />
    );
  }
  if (module === "crm") {
    return (
      <Panel title="Website enquiries" note="Call-back requests from the public website. Update their status in Follow Up."
        columns={["Name", "Mobile", "Interested in", "Status", "Received"]}
        rows={of("follow-up").filter((record) => record.owner === "website")
          .map((record) => [record.title.replace(/^Website call-back: /, ""), record.contact, record.reference, record.status, day(record)])}
        empty="No website enquiries yet." />
    );
  }
  if (module === "investor" || module === "investor-fund-ledger") {
    const fromLedger = module === "investor";
    const rows = moneyRows().filter((row) => row.source.startsWith(fromLedger ? "Investment ledger" : "Investor ·"));
    return (
      <Panel title={fromLedger ? "Entries from the Investment Fund Ledger" : "Entries from Investor Management"}
        note="Shown here so both investor sections give the same picture."
        columns={["Date", "Type", "Investor", "Money in", "Money out", "Reference"]}
        rows={rows.map((row) => [row.date, row.source, row.party, row.in ? rupees(row.in) : "", row.out ? rupees(row.out) : "", row.reference])}
        empty="No entries yet." />
    );
  }
  return null;
}

export { moneyRows, bookings };

export function LinkedData() {
  if (state.user?.role === "Sales Agent") return null;
  return <Linked key={state.active} module={state.active} />;
}



