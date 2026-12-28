// Account > Accounts Summary. Read-only: every figure is worked out from entries
// saved in Daybook, Expenses and other sections, so nothing is typed twice.
import { useUpdates } from "./liveSignals.js";
import { PagedTable } from "./Paged.jsx";
import { NumberCard } from "./NumberCard.jsx";
import { cellValue, showDate } from "./cellValue.jsx";
import { MoneyWords } from "./PrintMoney.jsx";
import { useEffect, useState } from "react";
import { state } from "./state.js";
import { api } from "./session.js";
import { isAdmin, navigateTo } from "./navigation.js";
import { renderApp } from "./screens.jsx";
import { StaffLayout } from "./Layout.jsx";
import { daybookData } from "./Daybook.jsx";
import { expenseData } from "./Reports.jsx";
import { moneyRows, bookings } from "./LinkedData.jsx";
import { emiSchedule, rupees, monthName } from "./emi.js";

const views = [
  ["overview", "Overview"],
  ["statement", "Client Statement"],
  ["dues", "Dues"],
  ["all", "All Transactions"],
];

const num = (value) => Number(String(value ?? "").replace(/[^\d.-]/g, "")) || 0;
const today = () => new Date().toLocaleDateString("en-CA");

function entries(commission) {
  const rows = moneyRows(commission);
  for (const record of state.records) {
    if (record.module === "daybook") {
      const data = daybookData(record);
      const amount = num(data.amount);
      if (!amount) continue;
      const out = data.entryType === "Payment";
      rows.push({ source: "Daybook", date: String(data.date || "").slice(0, 10), party: data.party,
        in: out ? 0 : amount, out: out ? amount : 0, mode: data.mode, reference: data.reference });
    }
    if (record.module === "expenses") {
      const data = expenseData(record);
      const amount = num(data.amount);
      if (!amount) continue;
      rows.push({ source: `Expense · ${data.category}`, date: String(data.date || "").slice(0, 10),
        party: data.employee || data.project, in: 0, out: amount, mode: data.paymentMode, reference: data.reference });
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

const totals = (rows) => rows.reduce((sum, row) => ({ in: sum.in + row.in, out: sum.out + row.out }), { in: 0, out: 0 });

function grouped(rows, keyOf) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key) || { in: 0, out: 0 };
    group.in += row.in;
    group.out += row.out;
    groups.set(key, group);
  }
  return [...groups];
}

function modeName(mode) {
  if (/cash/i.test(mode)) return "Cash";
  if (/upi/i.test(mode)) return "UPI";
  if (/cheque/i.test(mode)) return "Cheque";
  if (/bank|rtgs|neft|transfer/i.test(mode)) return "Bank / RTGS / NEFT";
  return "Mode not recorded";
}

function download(name, columns, rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    // Stops a spreadsheet from running a typed name as a formula.
    if (typeof value !== "number" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const csv = [columns, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}-${today()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Table({ title, note, columns, rows, empty, file, raw }) {
  return (
    <section className="panel linked-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {note ? <div className="hint">{note}</div> : null}
        </div>
        {file && rows.length ? (
          <button type="button" className="btn btn-soft btn-small no-print" onClick={() => download(file, columns, raw || rows)}>
            Download Excel (CSV)
          </button>
        ) : null}
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table stack-table">
            <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {row.map((value, cell) => (
                    <td key={cell} data-label={columns[cell]}>
                      {value === "" || value == null ? "—" : cellValue(value)}
                      {typeof raw?.[index]?.[cell] === "number" && <MoneyWords formatted={value} printOnly />}
                    </td>
                  ))}
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={columns.length} className="empty">{empty}</td></tr>}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

const money = (value) => (value ? rupees(value) : "");

function StatementAmount({ amount }) {
  const formatted = rupees(amount);
  return <>{formatted}<MoneyWords formatted={formatted} printOnly /></>;
}

function Cards({ items }) {
  return (
    <section className="dashboard-grid account-cards">
      {items.map(([label, value, note, entries]) => (
        <NumberCard key={label} label={label} value={value} note={note} items={entries}>
          <MoneyWords formatted={value} printOnly />
        </NumberCard>
      ))}
    </section>
  );
}

const moneyItem = (row) => ({
  title: row.party || row.source,
  info: [row.party && row.source, row.mode, row.reference],
  value: row.in && row.out ? `${rupees(row.in)} in · ${rupees(row.out)} out` : `${row.out ? "− " : ""}${rupees(row.in || row.out)}`,
  date: row.date && showDate(row.date),
});

function Overview({ rows }) {
  const sum = totals(rows);
  const line = ([name, group]) => [name, rupees(group.in), rupees(group.out), rupees(group.in - group.out)];
  const raw = ([name, group]) => [name, group.in, group.out, group.in - group.out];
  const months = grouped(rows, (row) => (row.date ? row.date.slice(0, 7) : ""))
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, group]) => [key ? monthName(`${key}-01`) : "No date", group]);
  const modes = grouped(rows, (row) => modeName(row.mode));
  return (
    <>
      <Cards items={[
        ["Money in", rupees(sum.in), "Receipts and investments", rows.filter((row) => row.in).map(moneyItem)],
        ["Money out", rupees(sum.out), "Payments and expenses", rows.filter((row) => row.out).map(moneyItem)],
        ["Net (in − out)", rupees(sum.in - sum.out), "Opening balance not included", rows.map(moneyItem)],
        ["Transactions", rows.length, "In the chosen dates", rows.map(moneyItem)],
      ]} />
      <Table title="Month-wise money" file="month-wise" columns={["Month", "Money in", "Money out", "Net"]}
        rows={months.map(line)} raw={months.map(raw)} empty="No money entries yet." />
      <Table title="Cash, bank, UPI and cheque" file="mode-wise" columns={["Payment mode", "Money in", "Money out", "Net"]}
        rows={modes.map(line)} raw={modes.map(raw)} empty="No money entries yet." />
    </>
  );
}

const nameKey = (name) => String(name || "").trim().replace(/\s+/g, " ").toLowerCase();

function Statement({ rows }) {
  const [chosen, setChosen] = useState("");
  const names = new Map();
  for (const row of rows) if (nameKey(row.party)) names.set(nameKey(row.party), String(row.party).trim());
  const list = [...names].sort((a, b) => a[1].localeCompare(b[1]));
  const found = rows.filter((row) => chosen && nameKey(row.party) === chosen).reverse();
  let running = 0;
  const lines = found.map((row) => {
    running += row.in - row.out;
    return [row.date, row.source, row.mode, row.reference, row.in, row.out, running];
  });
  const sum = totals(found);
  return (
    <>
      <label className="plot-field account-pick no-print">
        <span>Choose a person or party</span>
        <select value={chosen} onChange={(event) => setChosen(event.target.value)}>
          <option value="">Select name</option>
          {list.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <Table title={chosen ? `Client Statement — ${names.get(chosen) || ""}` : "Client Statement"}
        note={chosen ? <>Received from them <StatementAmount amount={sum.in} />{" \u00b7 Paid to them "}<StatementAmount amount={sum.out} /></> : "All money received from and paid to one person, oldest first."}
        file="client-statement" columns={["Date", "From section", "Mode", "Reference", "Money in", "Money out", "Net so far"]}
        rows={lines.map((line) => [...line.slice(0, 4), money(line[4]), money(line[5]), rupees(line[6])])} raw={lines}
        empty={chosen ? "No entries for this name in the chosen dates." : "Choose a name above."} />
    </>
  );
}

function Dues({ commission }) {
  const now = today();
  const due = bookings().filter((item) => item.balance > 0).map((item) => {
    const plan = item.data.paymentPlan === "Installments" ? emiSchedule(item.data) : null;
    let overdue = 0;
    let next = null;
    if (plan) {
      const expected = plan.rows.filter((row) => row.due < now).reduce((sum, row) => sum + row.amount, 0);
      const paidTowardsEmi = Math.max(item.received - num(item.data.bookingAmount), 0);
      overdue = Math.min(Math.max(expected - paidTowardsEmi, 0), item.balance);
      next = plan.rows.find((row) => row.due >= now);
    }
    return { ...item, overdue, next: next?.due || "" };
  }).sort((a, b) => b.overdue - a.overdue || b.balance - a.balance);
  const receivable = due.reduce((sum, item) => sum + item.balance, 0);
  const overdue = due.reduce((sum, item) => sum + item.overdue, 0);

  const associates = new Map();
  for (const item of commission?.assignments || []) {
    const row = associates.get(item.agentId) || { name: item.agentName || item.agentId, pending: 0, payable: 0 };
    row.pending += item.pending / 100;
    row.payable += item.payable / 100;
    associates.set(item.agentId, row);
  }
  const owed = [...associates.values()].filter((row) => row.pending > 0);
  const payable = owed.reduce((sum, row) => sum + row.payable, 0);

  const dueItem = (item, amount) => ({
    key: item.record.id, title: item.name, info: [item.where, item.mobile], value: rupees(amount),
    open: () => navigateTo("customer-ledger", { selectedId: item.record.id }),
  });

  return (
    <>
      <Cards items={[
        ["To receive", rupees(receivable), "Balance on all bookings", due.map((item) => dueItem(item, item.balance))],
        ["EMI overdue", rupees(overdue), "Instalments past their date", due.filter((item) => item.overdue > 0).map((item) => dueItem(item, item.overdue))],
        ...(commission ? [["Commission to pay", rupees(payable), "Approved and due now", owed.filter((row) => row.payable > 0).map((row) => ({ title: row.name, value: rupees(row.payable) }))]] : []),
      ]} />
      <Table title="Money to receive from buyers" note="As on today. Overdue compares past EMI dates with the payment recorded on the plot."
        file="buyer-dues" columns={["Buyer", "Mobile", "Plot", "Plot value", "Received", "Balance", "Overdue", "Next EMI date"]}
        rows={due.map((item) => [item.name, item.mobile, item.where, rupees(item.total), rupees(item.received), rupees(item.balance), money(item.overdue), item.next])}
        raw={due.map((item) => [item.name, item.mobile, item.where, item.total, item.received, item.balance, item.overdue, item.next])}
        empty="No buyer owes anything right now." />
      {commission ? (
        <Table title="Commission to pay to partners" note="From Partner Management."
          file="commission-dues" columns={["Partner", "Total pending", "Approved, due now"]}
          rows={owed.map((row) => [row.name, rupees(row.pending), rupees(row.payable)])}
          raw={owed.map((row) => [row.name, row.pending, row.payable])}
          empty="No commission is pending." />
      ) : null}
    </>
  );
}

function All({ rows }) {
  const [query, setQuery] = useState("");
  const found = rows.filter((row) => `${row.party} ${row.source} ${row.mode} ${row.reference}`.toLowerCase().includes(query.trim().toLowerCase()));
  const sum = totals(found);
  return (
    <>
      <label className="plot-field account-pick no-print">
        <span>Search name, section, mode or reference</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <Table title="All transactions" note={<>{found.length} entries{" \u00b7 In "}<StatementAmount amount={sum.in} />{" \u00b7 Out "}<StatementAmount amount={sum.out} /></>}
        file="transactions" columns={["Date", "From section", "Name", "Money in", "Money out", "Mode", "Reference"]}
        rows={found.map((row) => [row.date, row.source, row.party, money(row.in), money(row.out), row.mode, row.reference])}
        raw={found.map((row) => [row.date, row.source, row.party, row.in, row.out, row.mode, row.reference])}
        empty="No entries found." />
    </>
  );
}

export function AccountSummary() {
  const [commission, setCommission] = useState(null);
  const [range, setRange] = useState({ from: "", to: "" });
  const update = useUpdates();
  useEffect(() => {
    if (!isAdmin()) return;
    api("/api/sales-commission", {}, { redirectOnUnauthorized: false }).then(setCommission, () => {});
  }, [update]);
  const view = state.accountView || "overview";
  const rows = entries(commission).filter(
    (row) => (!range.from || row.date >= range.from) && (!range.to || (row.date && row.date <= range.to)),
  );
  const open = (next) => {
    state.accountView = next;
    renderApp();
  };
  return (
    <StaffLayout>
    <div className="account-summary">
      <section className="page-head">
        <div>
          <div className="eyebrow">ACCOUNT</div>
          <h1>Accounts Summary</h1>
          <p className="hint">
            Worked out from Daybook, Expenses, bookings and other payments. Enter each payment in one place only, or it is counted twice.
            {isAdmin() ? "" : " Shows only the sections your login can open."}
          </p>
        </div>
        <button type="button" className="btn btn-outline no-print" onClick={() => window.print()}>Print</button>
      </section>
      <nav className="plot-tabs no-print" aria-label="Accounts summary views">
        {views.map(([key, label]) => (
          <button key={key} type="button" className={"plot-tab " + (view === key ? "active" : "")} onClick={() => open(key)}>{label}</button>
        ))}
      </nav>
      {view !== "dues" ? (
        <div className="account-range no-print">
          {[["from", "From date"], ["to", "To date"]].map(([key, label]) => (
            <label className="plot-field" key={key}>
              <span>{label}</span>
              <input type="date" value={range[key]} onChange={(event) => setRange({ ...range, [key]: event.target.value })} />
            </label>
          ))}
          {range.from || range.to ? (
            <button type="button" className="btn btn-outline btn-small" onClick={() => setRange({ from: "", to: "" })}>Show all dates</button>
          ) : null}
        </div>
      ) : null}
      {view === "overview" && <Overview rows={rows} />}
      {view === "statement" && <Statement rows={rows} />}
      {view === "dues" && <Dues commission={commission} />}
      {view === "all" && <All rows={rows} />}
    </div>
    </StaffLayout>
  );
}
