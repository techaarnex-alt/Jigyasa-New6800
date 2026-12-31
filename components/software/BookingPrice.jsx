import { useEffect, useRef, useState } from "react";
import { bookingPrice, developmentRate, plotDevelopment } from "../../features/erp-core/booking-price.js";
import { EditSizeButton } from "./PlotSizeDialog.jsx";
import { rupees } from "./emi.js";
import { isCornerPlot, plotSides } from "./PlotCards.jsx";
import { plotArea, plotData, plotFinancials, plotRecords } from "./Plots.jsx";

export const plotChosenEvent = "staff:registration-plot-chosen";
const watched = ["basicPrice", "plcPercent", "developmentCharges"];

// A booking saved before PLC and development charges were added keeps its old total
// until its basic price is changed or development charges are entered.
export function formPrice(values, initial, existing) {
  const unchanged = existing && !initial.totalPrice &&
    !Number(values.developmentCharges) && Number(values.basicPrice) === Number(initial.basicPrice) &&
    Number(values.plcPercent || 0) === Number(initial.plcPercent || 0);
  return unchanged ? null : bookingPrice(values);
}

function findPlot({ project, block, plotNumber }) {
  const record = plotRecords().find((item) => {
    const plot = plotData(item);
    return plot.project === project && (plot.block || "") === (block || "") &&
      String(plot.number) === String(plotNumber);
  });
  return record ? { ...plotData(record), recordId: record.id } : null;
}

const plotPlc = (plot) => (plot && plotFinancials(plot).plcPercent ? String(plotFinancials(plot).plcPercent) : "");

// The PLC a booking opens with: its own, or its plot's when it was saved before PLC was kept on bookings.
export function withPlc(booking) {
  const own = Number(booking.plcPercent) ? booking.plcPercent : "";
  return { ...booking, plcPercent: booking.totalPrice ? own : plotPlc(findPlot(booking)) };
}

export function BookingPrice({ initial, existing }) {
  const target = useRef(null);
  const filled = useRef("");
  const filledDevelopment = useRef("");
  const [plot, setPlot] = useState(null);
  const [values, setValues] = useState(() =>
    Object.fromEntries(watched.map((name) => [name, String(initial[name] || "")])),
  );

  useEffect(() => {
    const form = target.current.closest("form");
    const read = () => {
      const data = new FormData(form);
      setValues(Object.fromEntries(watched.map((name) => [name, String(data.get(name) || "")])));
    };
    const choose = () => {
      const chosen = findPlot(Object.fromEntries(new FormData(form)));
      setPlot(chosen);
      if (existing) return;
      // The plot's own price is filled in, and never replaces an amount typed by the user.
      const field = form.elements.basicPrice;
      if (field.value === filled.current) {
        const basic = chosen ? plotFinancials(chosen).basicValue : 0;
        field.value = filled.current = basic ? String(Math.round(basic * 100) / 100) : "";
      }
      // Development charges follow the plot's area, unless the user has changed or cleared them.
      const development = form.elements.developmentCharges;
      if (development.value === filledDevelopment.current)
        development.value = filledDevelopment.current = chosen ? String(plotDevelopment(plotArea(chosen)) || "") : "";
      // PLC belongs to the plot, so each plot brings its own; it can then be changed here.
      form.elements.plcPercent.value = plotPlc(chosen);
    };
    choose();
    form.addEventListener(plotChosenEvent, choose);
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener(plotChosenEvent, choose);
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
    };
  }, [existing]);

  // The EMI plan also follows this form, so tell it once the chosen plot's price is filled in.
  useEffect(() => {
    target.current.closest("form").dispatchEvent(new Event("input"));
  }, [plot]);

  const { plcPercent } = values;
  const price = formPrice(values, initial, existing);
  const area = plot ? plotArea(plot) : 0;
  return (
    <div ref={target} className="registration-field full booking-price">
      {plot && (
        <p className="booking-price-plot">
          <strong>{"Plot " + plot.number}</strong>
          {[plotSides(plot), area && area.toLocaleString("en-IN") + " sq ft", isCornerPlot(plot) && "Corner plot"]
            .filter(Boolean)
            .map((text) => <span key={text}>{text}</span>)}
          <EditSizeButton id={plot.recordId} />
        </p>
      )}
      <div className="booking-price-options">
      <label className="registration-field">
        <span>PLC % (optional)</span>
        <input
          name="plcPercent"
          type="number"
          min="0"
          max="100"
          step="0.01"
          defaultValue={initial.plcPercent || ""}
          placeholder="Leave blank if not applicable"
        />
      </label>
      <label className="registration-field">
        <span>Development charges (optional)</span>
        <input
          name="developmentCharges"
          type="number"
          min="0"
          step="0.01"
          defaultValue={initial.developmentCharges || ""}
          placeholder="Leave blank if not applicable"
        />
        <small className="field-help">
          {area ? `${rupees(developmentRate)} × ${area.toLocaleString("en-IN")} sq ft = ${rupees(plotDevelopment(area))}` : `${rupees(developmentRate)} per sq ft of the plot`}
        </small>
      </label>
      </div>
      {price ? (
        <dl className="booking-price-total" aria-live="polite">
          <div><dt>Basic price</dt><dd>{rupees(price.basic)}</dd></div>
          <div>
            <dt>{Number(plcPercent) ? `PLC (${plcPercent}%${plot && isCornerPlot(plot) ? ", corner plot" : ""})` : "PLC"}</dt>
            <dd>{Number(plcPercent) ? rupees(price.plc) : "Not applicable"}</dd>
          </div>
          <div><dt>Development charges</dt><dd>{price.development ? rupees(price.development) : "Not added"}</dd></div>
          <div className="total"><dt>Total price</dt><dd>{rupees(price.total)}</dd></div>
        </dl>
      ) : (
        <p className="registration-inventory-note">
          This older booking keeps the total it was saved with. The total is worked out again when you change its basic price, PLC or development charges.
        </p>
      )}
    </div>
  );
}
