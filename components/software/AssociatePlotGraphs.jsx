import { useState } from "react";

const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const currentMonth = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date()).slice(0, 7);

// Indian financial year: April to March. 2026 means Apr 2026 – Mar 2027.
const financialYear = (month) => Number(month.slice(0, 4)) - (Number(month.slice(5, 7)) < 4 ? 1 : 0);

const yearMonths = (year) =>
  Array.from({ length: 12 }, (_, index) => {
    const month = ((index + 3) % 12) + 1;
    return (month < 4 ? year + 1 : year) + "-" + String(month).padStart(2, "0");
  });

const monthLabel = (key) => monthNames[Number(key.slice(5)) - 1] + " " + key.slice(2, 4);

// Whole-number axis: plots cannot be fractions.
function axis(max) {
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * Math.max(1, Math.ceil(max / step));
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) };
}

function Graph({ name, months, counts, scale }) {
  const width = 640, height = 220, left = 34, right = 8, upper = 18, lower = 28;
  const plotWidth = width - left - right, plotHeight = height - upper - lower;
  const slot = plotWidth / months.length;
  const y = (value) => upper + plotHeight - (value / scale.top) * plotHeight;
  const summary = months.map((month, i) => monthLabel(month) + ": " + counts[i]).join(", ");
  return (
    <svg className="plot-graph" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Plots sold per month by ${name}. ${summary}`}>
      {scale.ticks.map((tick) => (
        <g key={tick}>
          <line className="plot-graph-grid" x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} />
          <text x={left - 8} y={y(tick) + 4} textAnchor="end">{tick}</text>
        </g>
      ))}
      {months.map((month, i) => {
        const x = left + slot * i + slot / 2;
        return (
          <g key={month}>
            {counts[i] > 0 && (
              <>
                <rect className="plot-graph-bar" x={x - 13} y={y(counts[i])} width={26} height={y(0) - y(counts[i])} rx={3}>
                  <title>{`${monthLabel(month)}: ${counts[i]} plot(s) sold`}</title>
                </rect>
                <text className="plot-graph-value" x={x} y={y(counts[i]) - 5} textAnchor="middle">{counts[i]}</text>
              </>
            )}
            <text x={x} y={height - 8} textAnchor="middle">{monthNames[Number(month.slice(5)) - 1]}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function AssociatePlotGraphs({ agents, sales, unassigned = 0 }) {
  const sold = sales.filter((sale) => sale.saleStatus === "Sold" && /^\d{4}-\d{2}/.test(sale.soldDate || ""));
  const thisYear = financialYear(currentMonth());
  const years = [...new Set([thisYear, ...sold.map((sale) => financialYear(sale.soldDate.slice(0, 7)))])].sort((a, b) => b - a);
  const [year, setYear] = useState(thisYear);
  const months = yearMonths(year);

  const rows = agents
    .map((agent) => {
      const counts = months.map(
        (month) => sold.filter((sale) => sale.agentId === agent.id && sale.soldDate.slice(0, 7) === month).length,
      );
      return { agent, counts, total: counts.reduce((sum, n) => sum + n, 0) };
    })
    .sort((a, b) => b.total - a.total || a.agent.name.localeCompare(b.agent.name));

  // One scale for every graph, so bar heights can be compared between associates.
  const scale = axis(Math.max(1, ...rows.flatMap((row) => row.counts)));

  return (
    <section className="panel sales-panel">
      <div className="panel-head">
        <h2>Plots sold per month by partner</h2>
        <label>
          Financial year{" "}
          <select className="search" value={year} onChange={(event) => setYear(Number(event.target.value))}>
            {years.map((item) => (
              <option key={item} value={item}>{`${item}–${String(item + 1).slice(2)}`}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="panel-body">
        {rows.length ? (
          <div className="plot-graph-list">
            {rows.map(({ agent, counts, total }) => (
              <article className="plot-graph-card" key={agent.id}>
                <h3>
                  {agent.name} <small>{agent.id}</small>
                  <span>{total} {total === 1 ? "plot" : "plots"} sold</span>
                </h3>
                <div className="plot-graph-scroll">
                  <Graph name={agent.name} months={months} counts={counts} scale={scale} />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">Create a partner account to see monthly graphs.</div>
        )}
        {unassigned > 0 && (
          <p className="hint">
            {unassigned} sold {unassigned === 1 ? "plot has" : "plots have"} no partner assigned, so {unassigned === 1 ? "it is" : "they are"} not in these graphs.
          </p>
        )}
      </div>
    </section>
  );
}
