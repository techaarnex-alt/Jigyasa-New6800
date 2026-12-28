// A figure on a card. Given the entries behind it, the card is a button that lists them.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { showDate } from "./cellValue.jsx";
import { rupees } from "./emi.js";
import { canOpenRecord, openRecord } from "./openRecord.js";
import { plotData } from "./Plots.jsx";
import { modules, state } from "./state.js";

const styles = {
  metric: ["metric", "metric-label", "metric-number", "metric-note"],
  insight: ["insight-card", "insight-label", "insight-value", "insight-note"],
  expense: ["expense-total", "label", "amount", "note"],
};
const pageSize = 50;
const sectionOf = (record) =>
  record.module === "buyers" ? "Buyer Management" : modules.find((module) => module.id === record.module)?.label || record.module;

function recordItem(record) {
  const module = modules.find((item) => item.id === record.module);
  const amount = String(record.amount || "").trim();
  const isMoney = /^\d+(\.\d+)?$/.test(amount) && /amount|value|price|salary|rate|cost|fund|₹|undefined/i.test(String(module?.amountLabel));
  const item = {
    key: record.id,
    title: record.title || "Untitled",
    info: [record.contact, state.records.find((other) => other.id === record.reference)?.title || record.reference],
    value: isMoney ? rupees(Number(amount)) : amount,
    status: record.status,
    section: sectionOf(record),
    date: showDate(record.updatedAt || record.createdAt),
    open: canOpenRecord(record) ? () => openRecord(record) : null,
  };
  if (record.module === "plot-management") {
    const plot = plotData(record);
    if (plot.entity === "plot") {
      item.title = `Plot ${plot.number || record.title}`;
      item.info = [plot.project, plot.block && `Block ${plot.block}`, plot.buyerName];
    } else item.info = [plot.entity === "block" ? "Block" : "Project", plot.project || plot.location];
  }
  return item;
}

// An entry is a saved record, a record with its own figure ({ record, value }), or a plain line.
export function numberItem(entry) {
  if (entry.module && entry.id) return recordItem(entry);
  return entry.record ? { ...recordItem(entry.record), ...entry } : entry;
}

function NumberList({ title, value, items, empty, onClose }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("");
  const [limit, setLimit] = useState(pageSize);
  useEffect(() => dialog.current.showModal(), []);
  const rows = items.map(numberItem);
  const sections = new Map();
  for (const row of rows) if (row.section) sections.set(row.section, (sections.get(row.section) || 0) + 1);
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const found = rows.filter((row) => {
    const text = [row.title, ...[row.info].flat(), row.value, row.status, row.section].join(" ").toLowerCase();
    return (!section || row.section === section) && words.every((word) => text.includes(word));
  });
  const close = () => dialog.current.close();
  return createPortal(
    <dialog ref={dialog} className="number-list" aria-labelledby="number-list-title" onClose={onClose}
      onClick={(event) => event.target === dialog.current && close()}>
      <div className="number-list-body">
        <div className="number-list-head">
          <div>
            <h2 id="number-list-title">{title}</h2>
            <p>{String(value) === String(rows.length) ? "" : `${value} · `}{rows.length} {rows.length === 1 ? "entry" : "entries"}</p>
          </div>
          <button type="button" className="btn btn-outline btn-small" onClick={close}>Close</button>
        </div>
        {rows.length > 5 && (
          <div className="number-list-tools">
            <input type="search" aria-label="Search this list" placeholder="Search name, mobile, plot…" value={query}
              onChange={(event) => { setQuery(event.target.value); setLimit(pageSize); }} />
            {sections.size > 1 && (
              <select aria-label="Section" value={section} onChange={(event) => { setSection(event.target.value); setLimit(pageSize); }}>
                <option value="">All sections ({rows.length})</option>
                {[...sections].sort((a, b) => b[1] - a[1]).map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
              </select>
            )}
          </div>
        )}
        <ul>
          {found.slice(0, limit).map((row, index) => {
            const Row = row.open ? "button" : "div";
            return (
              <li key={row.key || index}>
                <Row className="number-row" {...(row.open && { type: "button", onClick: () => { onClose(); row.open(); } })}>
                  <span className="number-row-main">
                    <strong>{row.title}</strong>
                    <span>{[sections.size > 1 && row.section, ...[row.info].flat(), row.date].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="number-row-side">
                    {row.value && <b>{row.value}</b>}
                    {row.status && <span className="status">{row.status}</span>}
                    {row.open && <span className="number-row-open">Open ›</span>}
                  </span>
                </Row>
              </li>
            );
          })}
        </ul>
        {!found.length && <p className="empty">{rows.length ? "Nothing matches your search." : empty || "There are no entries here right now."}</p>}
        {found.length > limit && (
          <button type="button" className="btn btn-soft number-list-more" onClick={() => setLimit(limit + pageSize)}>
            Show more ({found.length - limit} left)
          </button>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

export function NumberCard({ label, value, note, items, empty, variant = "metric", className = "", children }) {
  const [open, setOpen] = useState(false);
  const [card, labelClass, valueClass, noteClass] = styles[variant];
  const content = (
    <>
      <span className={labelClass}>{label}</span>
      <span className={valueClass}>{value}</span>
      {children}
      {note ? <span className={noteClass}>{note}</span> : null}
    </>
  );
  if (!items) return <article className={`number-card ${card} ${className}`}>{content}</article>;
  return (
    <>
      <button type="button" className={`number-card clickable ${card} ${className}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {content}
      </button>
      {open && <NumberList title={label} value={value} items={items} empty={empty} onClose={() => setOpen(false)} />}
    </>
  );
}
