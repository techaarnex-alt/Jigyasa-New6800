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
import { printStatement } from "./statement.js";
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
        party: data.employee || data.project, in: data.entryType === "Receipt" ? amount : 0, out: data.entryType === "Receipt" ? 0 : amount, mode: data.paymentMode, reference: data.reference });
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
  if (/bank|rtgs|neft|imps|transfer/i.test(mode)) return "Bank transfers";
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

function Table({ title, note, columns, rows, empty, file, raw, action }) {
  return (
    <section className="panel linked-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {note ? <div className="hint">{note}</div> : null}
        </div>
        <div className="action-row no-print">
          {action}
          {file && rows.length ? (
            <button type="button" className="btn btn-soft btn-small" onClick={() => download(file, columns, raw || rows)}>
              Download Excel (CSV)
            </button>
          ) : null}
        </div>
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
  const [plot, setPlot] = useState("");
  const [query, setQuery] = useState("");
  // Every booking, cancelled ones last.
  const byPlot = (a, b) => a.where.localeCompare(b.where, undefined, { numeric: true });
  const all = [...bookings().sort(byPlot), ...bookings({ cancelled: true }).sort(byPlot)];
  const names = new Map();
  for (const name of [...rows.map((row) => row.party), ...all.map((item) => item.name)])
    if (nameKey(name)) names.set(nameKey(name), String(name).trim());
  const list = [...names].sort((a, b) => a[1].localeCompare(b[1]));
  const plotLabel = (item) => item.where + (item.record.cancellation ? " (cancelled)" : "");
  const choose = (name, plotId = "") => {
    setChosen(name);
    setPlot(plotId);
    setQuery("");
  };

  // Search finds each plot of a client on its own line, and also people without a plot.
  // "plot 2" means exactly plot 2, not plot 23 or a mobile number with a 2 in it.
  const plotNumber = /\bplot\s*([\w-]*\d[\w-]*)/i.exec(query)?.[1].toLowerCase();
  const terms = query.toLowerCase().replace(/\bplot\s*[\w-]*\d[\w-]*/, " ").split(/\s+/).filter(Boolean);
  const searching = query.trim() !== "";
  const matches = (...details) => terms.every((term) => details.join(" ").toLowerCase().includes(term));
  const withPlot = new Set(all.map((item) => nameKey(item.name)));
  const results = searching ? [
    ...all.filter((item) => (!plotNumber || String(item.data.plotNumber).toLowerCase() === plotNumber) && matches(item.name, item.mobile, item.data.customerId, item.where)).map((item) => ({
      key: item.record.id, title: item.name, info: [item.mobile, item.data.customerId].filter(Boolean).join(" / "),
      where: plotLabel(item), pick: () => choose(nameKey(item.name), item.record.id),
    })),
    ...list.filter(([key, name]) => !plotNumber && !withPlot.has(key) && matches(name)).map(([key, name]) => ({ key, title: name, info: "", where: "No plot booking", pick: () => choose(key) })),
  ] : [];

  const booked = all.filter((item) => chosen && nameKey(item.name) === chosen);
  const selected = booked.find((item) => item.record.id === plot);
  const toPrint = selected ? [selected] : booked;
  const found = rows.filter((row) => chosen && nameKey(row.party) === chosen && (!selected || row.bookingId === selected.record.id)).reverse();
  let running = 0;
  const lines = found.map((row) => {
    running += row.in - row.out;
    return [row.date, row.source, row.mode, row.reference, row.in, row.out, running];
  });
  const sum = totals(found);
  return (
    <>
      <form className="statement-pick no-print" role="search" onSubmit={(event) => {
        event.preventDefault();
        if (results.length === 1) results[0].pick();
      }}>
        <label className="plot-field">
          <span>Search client</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, mobile, customer ID or plot" />
        </label>
        <label className="plot-field">
          <span>Choose a person or party</span>
          <select value={chosen} onChange={(event) => choose(event.target.value)}>
            <option value="">Select name</option>
            {list.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        {booked.length > 0 && (
          <label className="plot-field">
            <span>Plot for the statement</span>
            <select value={selected ? plot : ""} onChange={(event) => setPlot(event.target.value)}>
              {booked.length > 1 && <option value="">{`All plots (${booked.length})`}</option>}
              {booked.length === 1 && <option value="">{plotLabel(booked[0])}</option>}
              {booked.length > 1 && booked.map((item) => <option key={item.record.id} value={item.record.id}>{plotLabel(item)}</option>)}
            </select>
          </label>
        )}
      </form>
      {searching && (
        <div className="buyer-search-results statement-results no-print">
          <p className="hint" role="status">{results.length ? `${results.length} found. Select the plot you want the statement for.` : "Nothing found. Try another name, mobile, customer ID or plot."}</p>
          {results.length > 0 && <ul>
            {results.slice(0, 20).map((item) => <li key={item.key}>
              <div><strong>{item.title}</strong>
                {item.info && <div className="hint">{item.info}</div>}
                <div>{item.where}</div>
              </div>
              <button type="button" className="btn btn-outline btn-small" onClick={item.pick}>Select</button>
            </li>)}
          </ul>}
          {results.length > 20 && <p className="hint">Showing the first 20. Type more to narrow the list.</p>}
        </div>
      )}
      <Table title={chosen ? `Client Statement — ${names.get(chosen) || ""}` : "Client Statement"}
        note={chosen ? <>{selected && <>{plotLabel(selected)}<br /></>}Received from them <StatementAmount amount={sum.in} />{" \u00b7 Paid to them "}<StatementAmount amount={sum.out} /></> : "All money received from and paid to one person, oldest first."}
        action={toPrint.length ? (
          <button type="button" className="btn btn-gold btn-small" onClick={() => printStatement(toPrint.map((item) => item.record))}>
            {toPrint.length > 1 ? `Print all ${toPrint.length} plots` : "Print statement"}
          </button>
        ) : null}
        file="client-statement" columns={["Date", "From section", "Mode", "Reference", "Money in", "Money out", "Net so far"]}
        rows={lines.map((line) => [...line.slice(0, 4), money(line[4]), money(line[5]), rupees(line[6])])} raw={lines}
        empty={chosen ? "No entries here in the chosen dates." : "Search or choose a name above."} />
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
        ...(commission ? [["Commission to pay", rupees(payable), "Eligible and due now", owed.filter((row) => row.payable > 0).map((row) => ({ title: row.name, value: rupees(row.payable) }))]] : []),
      ]} />
      <Table title="Money to receive from buyers" note="As on today. Overdue compares past EMI dates with the payment recorded on the plot."
        file="buyer-dues" columns={["Buyer", "Mobile", "Plot", "Plot value", "Received", "Balance", "Overdue", "Next EMI date"]}
        rows={due.map((item) => [item.name, item.mobile, item.where, rupees(item.total), rupees(item.received), rupees(item.balance), money(item.overdue), item.next])}
        raw={due.map((item) => [item.name, item.mobile, item.where, item.total, item.received, item.balance, item.overdue, item.next])}
        empty="No buyer owes anything right now." />
      {commission ? (
        <Table title="Commission to pay to partners" note="From Partner Management."
          file="commission-dues" columns={["Partner", "Total pending", "Due now"]}
          rows={owed.map((row) => [row.name, rupees(row.pending), rupees(row.payable)])}
          raw={owed.map((row) => [row.name, row.pending, row.payable])}
          empty="No commission is pending." />
      ) : null}
    </>
  );
}

function All({ rows }) {
  const [query, setQuery] = useState("");
  const found = rows.filter((row) => `${row.party} ${row.source} ${row.mode} ${row.account || ""} ${row.reference}`.toLowerCase().includes(query.trim().toLowerCase()));
  const sum = totals(found);
  return (
    <>
      <label className="plot-field account-pick no-print">
        <span>Search name, section, mode, ledger or reference</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <Table title="All transactions" note={<>{found.length} entries{" \u00b7 In "}<StatementAmount amount={sum.in} />{" \u00b7 Out "}<StatementAmount amount={sum.out} /></>}
        file="transactions" columns={["Date", "From section", "Name", "Money in", "Money out", "Mode", "Ledger", "Reference"]}
        rows={found.map((row) => [row.date, row.source, row.party, money(row.in), money(row.out), row.mode, row.account, row.reference])}
        raw={found.map((row) => [row.date, row.source, row.party, row.in, row.out, row.mode, row.account, row.reference])}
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
        <div className="action-row no-print">
          {isAdmin() && <button type="button" className="btn btn-outline" onClick={() => navigateTo("partner-payments")}>Partner Payments</button>}
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>Print</button>
        </div>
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
