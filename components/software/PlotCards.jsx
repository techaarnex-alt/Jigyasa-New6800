// The plot cards and colour key shared by the admin's Plot Management and the partner portal.
import "./partner-business.css";

export const plotCardStatuses = ["Available", "Hold", "Booked", "Sold", "Free", "Cancelled"];

export const plotSides = ({ width, height }) =>
  Number(width) > 0 && Number(height) > 0 ? `${Number(width)} × ${Number(height)} ft` : "";

// Plots saved before the Corner plot field may say so under Plot facing.
export const isCornerPlot = ({ corner, facing }) =>
  corner ? corner === "Yes" : /corner/i.test(facing || "");

const plotRupees = (value) => "₹" + Math.round(Number(value) || 0).toLocaleString("en-IN");

function plcText({ plcPercent, plcAmount }) {
  if (!(Number(plcPercent) > 0)) return "";
  return `PLC ${Number(plcPercent)}%` + (Number(plcAmount) > 0 ? " · " + plotRupees(plcAmount) : "");
}

// What a partner sees after opening a plot card.
export function plotSummary(plot) {
  const plc = Number(plot.plcAmount) || 0, price = Number(plot.saleValue) || 0;
  return {
    number: plot.number,
    project: plot.project,
    block: plot.block,
    size: plotSides(plot),
    area: plot.area ? plot.area + " sq ft" : "",
    facing: plot.facing,
    cornerPlot: isCornerPlot(plot) ? "Yes" : "No",
    ratePerSqFt: Number(plot.rate) ? plotRupees(plot.rate) : "",
    basicPrice: price ? plotRupees(price - plc) : "",
    preferentialLocationCharge: plcText(plot),
    totalPrice: price ? plotRupees(price) : "",
    status: plot.status,
  };
}

export const byPlotNumber = (a, b) =>
  String(a.number).localeCompare(String(b.number), undefined, { numeric: true });

export function PlotLegend({ counts, statuses = plotCardStatuses }) {
  return (
    <div className="pb-legend">
      {statuses.map((status) => (
        <span key={status}>
          <i className={"pb-dot " + status.toLowerCase()} />
          {status}
          {counts && <b>{counts[status] || 0}</b>}
        </span>
      ))}
    </div>
  );
}

export function PlotCard({ project, block, number, area, status, plot = {}, ...button }) {
  const tone = status === "Available" ? "good" : status === "Cancelled" ? "bad" : "waiting";
  return (
    <button type="button" className={"pb-plot " + status.toLowerCase()} {...button}>
      <small>{project} · {block || "No block"}</small>
      <strong>{number}</strong>
      <span>{plotSides(plot) && <b>{plotSides(plot)}</b>}{area ? area + " sq ft" : "Size not entered"}</span>
      {(isCornerPlot(plot) || plcText(plot)) && (
        <span className="pb-corner">{[isCornerPlot(plot) && "Corner", plcText(plot)].filter(Boolean).join(" · ")}</span>
      )}
      <span className={"pb-badge " + tone}>{status}</span>
    </button>
  );
}
