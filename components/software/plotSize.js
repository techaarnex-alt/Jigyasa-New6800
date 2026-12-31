// Works out a plot's saved details after its size changes. Used by the Edit size window.
import { plotData, plotFinancials, plotPrefix } from "./Plots.jsx";

const round = (value) => Math.round(value * 100) / 100;

// Width × height, rounded to two decimals; 0 until both sides are entered.
export const areaOfSides = (width, height) =>
  Number(width) > 0 && Number(height) > 0 ? round(Number(width) * Number(height)) : 0;

// The area may differ from width × height, for plots that are not a plain rectangle.
export function checkedSize({ width, height, area }) {
  const sides = [width, height].map((value) => String(value ?? "").trim());
  if (sides.some(Boolean) && !areaOfSides(...sides))
    throw new Error("Enter both the plot width and height, or leave both blank.");
  const total = String(area ?? "").trim() ? Number(area) : areaOfSides(...sides);
  if (!Number.isFinite(total) || total < 0 || (String(area ?? "").trim() && !total))
    throw new Error("Enter a valid plot area.");
  return { width: sides[0], height: sides[1], area: total ? String(total) : "" };
}

function savedDetails(record) {
  if (!String(record.notes || "").startsWith(plotPrefix)) return plotData(record);
  try {
    return JSON.parse(record.notes.slice(plotPrefix.length));
  } catch {
    return plotData(record);
  }
}

export function resizedPlot(record, size) {
  const saved = savedDetails(record);
  const next = { ...plotData(record), ...size };
  const financial = plotFinancials(next);
  const amounts = {};
  for (const name of ["basicValue", "plcAmount", "saleValue", "companyValue", "partnerCommission", "netMargin"]) {
    // A plot without a rate has no price yet, so changing its size does not add one.
    if (financial[name] || Number(saved[name])) amounts[name] = String(financial[name]);
  }
  return { ...saved, ...size, ...amounts, id: record.id, entity: "plot", number: next.number, project: next.project, block: next.block };
}
