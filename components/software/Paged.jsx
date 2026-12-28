// Long tables and lists, shown a page at a time. Rows of the other pages are only hidden, so
// printing and "Download Excel" still take every row.
import { useLayoutEffect, useRef, useState } from "react";
import { state } from "./state.js";

const sizes = [20, 50, 100];

// Saving or editing draws the whole screen again, so the open page is remembered here
// until another section is opened.
let memory = { active: "", pages: new Map() };
function remembered() {
  if (memory.active !== state.active) memory = { active: state.active, pages: new Map() };
  return memory.pages;
}

// Where the list stands after its rows changed: one entry more or less keeps the page,
// a search or another filter starts again from the first.
export function pageFor(saved, total, size) {
  if (!saved || Math.abs(saved.total - total) > 1) return 0;
  return Math.max(0, Math.min(saved.page, Math.ceil(total / size) - 1));
}

const rowsOf = (holder) =>
  [...(holder.tBodies ? holder.tBodies[0]?.rows || [] : holder.children)].filter((row) => !row.hasAttribute("data-total"));

function Paged({ as: Holder, label = "entries", children, ...props }) {
  const holder = useRef(null);
  const key = useRef("");
  const [size, setSize] = useState(sizes[0]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  // Runs after every draw, because the rows belong to the page that uses this.
  useLayoutEffect(() => {
    const rows = rowsOf(holder.current);
    const pages = remembered();
    let next = page;
    let rowsPerPage = size;
    if (!key.current) {
      key.current = [
        holder.current.closest(".panel")?.querySelector("h2")?.textContent,
        holder.current.tHead?.textContent,
        document.querySelector(".plot-tab.active")?.textContent,
      ].join("|");
      const saved = pages.get(key.current);
      rowsPerPage = saved?.size || size;
      next = pageFor(saved, rows.length, rowsPerPage);
    } else next = pageFor({ page, total }, rows.length, size);
    rows.forEach((row, index) =>
      row.toggleAttribute("data-off-page", Math.floor(index / rowsPerPage) !== next));
    pages.set(key.current, { page: next, total: rows.length, size: rowsPerPage });
    setSize(rowsPerPage);
    setPage(next);
    setTotal(rows.length);
  });

  const pages = Math.ceil(total / size);
  const go = (next) => {
    setPage(next);
    const top = holder.current.getBoundingClientRect().top;
    if (top < 0) window.scrollBy(0, top - 110);
  };
  return (
    <>
      <Holder ref={holder} {...props}>{children}</Holder>
      {total > sizes[0] && (
        <nav className="pager no-print" aria-label="Pages">
          <span>{page * size + 1}–{Math.min((page + 1) * size, total)} of {total} {label}</span>
          <label>
            Rows
            <select value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(0); }}>
              {sizes.map((count) => <option key={count}>{count}</option>)}
            </select>
          </label>
          <div>
            <button type="button" className="btn btn-outline btn-small" disabled={!page} onClick={() => go(page - 1)}>Previous</button>
            <span aria-live="polite">Page {page + 1} of {pages}</span>
            <button type="button" className="btn btn-outline btn-small" disabled={page + 1 >= pages} onClick={() => go(page + 1)}>Next</button>
          </div>
        </nav>
      )}
    </>
  );
}

export const PagedTable = (props) => <Paged as="table" {...props} />;
export const PagedList = (props) => <Paged as="div" {...props} />;
