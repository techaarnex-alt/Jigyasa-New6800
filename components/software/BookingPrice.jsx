import { useEffect, useRef, useState } from "react";
import { bookingPrice, developmentRate, priceAtRate } from "../../features/erp-core/booking-price.js";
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

export function findPlot({ project, block, plotNumber }) {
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
  const rateField = useRef(null);
  const developmentChanged = useRef(false);
  const [plot, setPlot] = useState(() => findPlot(initial));
  const [values, setValues] = useState(() =>
    Object.fromEntries(watched.map((name) => [name, String(name === "developmentCharges" && !existing ? "" : initial[name] || "")])),
  );

  const area = plot ? plotArea(plot) : 0;
  const savedDevelopment = existing ? Number(initial.developmentCharges) : 0;
  const [developmentEnabled, setDevelopmentEnabled] = useState(savedDevelopment > 0);
  const [savedDevelopmentRate] = useState(() =>
    savedDevelopment > 0 && area && savedDevelopment !== priceAtRate(developmentRate, area)
      ? Number((savedDevelopment / area).toFixed(6))
      : "",
  );
  // Without a size there is nothing to multiply the rate by, so the price itself is asked for.
  const byRate = area > 0 || (!plot && !existing);
  const savedBasic = Number(initial.basicPrice) || "";

  useEffect(() => {
    const form = target.current.closest("form");
    // Keeps the basic price at rate × area. It runs before anything else reads the form.
    const priceFromRate = (event) => {
      if (event.target.name !== "ratePerSqft") return;
      const chosen = findPlot(Object.fromEntries(new FormData(form)));
      form.elements.basicPrice.value = (chosen && priceAtRate(event.target.value, plotArea(chosen))) || "";
    };
    const read = () => {
      const data = new FormData(form);
      setValues(Object.fromEntries(watched.map((name) => [name, String(data.get(name) || "")])));
    };
    const updateDevelopment = (chosen) => {
      const enabled = form.elements.includeDevelopment.checked;
      const customRate = form.elements.customDevelopmentRate.value;
      const amount = enabled && chosen ? priceAtRate(customRate || developmentRate, plotArea(chosen)) : 0;
      form.elements.developmentCharges.value = amount || "";
    };
    const toggleDevelopment = (event) => {
      if (!["includeDevelopment", "customDevelopmentRate"].includes(event.target.name)) return;
      setDevelopmentEnabled(form.elements.includeDevelopment.checked);
      developmentChanged.current = true;
      updateDevelopment(findPlot(Object.fromEntries(new FormData(form))));
    };
    const choose = () => {
      const chosen = findPlot(Object.fromEntries(new FormData(form)));
      setPlot(chosen);
      if (developmentChanged.current) updateDevelopment(chosen);
      if (existing) return;
      // The plot's own rate is filled in, and never replaces a rate typed by the user.
      const field = form.elements.ratePerSqft;
      if (field) {
        if (rateField.current !== field) {
          rateField.current = field;
          filled.current = field.value;
        }
        if (field.value === filled.current)
          field.value = filled.current = chosen && plotFinancials(chosen).rate ? String(plotFinancials(chosen).rate) : "";
        form.elements.basicPrice.value = (chosen && priceAtRate(field.value, plotArea(chosen))) || "";
      }
      // PLC belongs to the plot, so each plot brings its own; it can then be changed here.
      form.elements.plcPercent.value = plotPlc(chosen);
    };
    choose();
    form.addEventListener(plotChosenEvent, choose);
    form.addEventListener("input", priceFromRate, true);
    form.addEventListener("input", toggleDevelopment, true);
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener(plotChosenEvent, choose);
      form.removeEventListener("input", priceFromRate, true);
      form.removeEventListener("input", toggleDevelopment, true);
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
    };
  }, [existing, byRate]);

  // The EMI plan also follows this form, so tell it once the chosen plot's price is filled in.
  useEffect(() => {
    target.current.closest("form").dispatchEvent(new Event("input"));
  }, [plot]);

  const { plcPercent } = values;
  const price = formPrice(values, initial, existing);
  const basic = Number(values.basicPrice) || 0;
  const rate = area ? Math.round((basic / area) * 100) / 100 : 0;
  const atRate = rate > 0 && Math.abs(priceAtRate(rate, area) - basic) < 0.005 * area + 0.01;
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
      {byRate ? (
        <label className="registration-field" key="rate">
          <span>* Rate (₹ per sq ft)</span>
          <input
            name="ratePerSqft"
            type="number"
            min="0.01"
            step="0.01"
            required
            defaultValue={existing && rate ? rate : ""}
            placeholder="For example 1500"
          />
          {/* Not type="hidden": React would put its first value back on every update. */}
          <input name="basicPrice" type="number" step="any" hidden readOnly tabIndex={-1} defaultValue={savedBasic} />
          <small className="field-help">
            {basic && area ? `${rupees(rate)} × ${area.toLocaleString("en-IN")} sq ft = ${rupees(basic)}` : "Price is worked out from the plot's size"}
          </small>
        </label>
      ) : (
        <label className="registration-field" key="price">
          <span>* Basic price</span>
          <input name="basicPrice" type="number" min="0.01" step="0.01" required defaultValue={savedBasic} placeholder="Enter amount" />
          <small className="field-help">This plot has no size saved, so a rate cannot be used.</small>
        </label>
      )}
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
      <div className="booking-development">
        <label className="booking-development-toggle">
          <input name="includeDevelopment" type="checkbox" defaultChecked={savedDevelopment > 0} />
          <span>Add development charges</span>
        </label>
        <label className="registration-field" style={developmentEnabled ? undefined : { display: "none" }}>
          <span>Rate per sq ft</span>
          <input
            name="customDevelopmentRate"
            type="number"
            min="0.01"
            step="any"
            disabled={!developmentEnabled}
            defaultValue={savedDevelopmentRate}
            placeholder={String(developmentRate)}
          />
          <small className="field-help">
            {rupees(developmentRate)} per sq ft when blank.
            {!area && " Select a plot with a saved size."}
          </small>
        </label>
        <input
          name="developmentCharges"
          type="number"
          hidden
          readOnly
          tabIndex={-1}
          defaultValue={savedDevelopment || ""}
        />
      </div>
      </div>
      {price ? (
        <dl className="booking-price-total" aria-live="polite">
          <div><dt>{atRate ? `Basic price (${rupees(rate)} × ${area.toLocaleString("en-IN")} sq ft)` : "Basic price"}</dt><dd>{rupees(price.basic)}</dd></div>
          <div>
            <dt>{Number(plcPercent) ? `PLC (${plcPercent}%${plot && isCornerPlot(plot) ? ", corner plot" : ""})` : "PLC"}</dt>
            <dd>{Number(plcPercent) ? rupees(price.plc) : "Not applicable"}</dd>
          </div>
          <div><dt>Development charges</dt><dd>{price.development ? rupees(price.development) : "Not added"}</dd></div>
          <div className="total"><dt>Total price</dt><dd>{rupees(price.total)}</dd></div>
        </dl>
      ) : (
        <p className="registration-inventory-note">
          This older booking keeps the total it was saved with. The total is worked out again when you change its rate, PLC or development charges.
        </p>
      )}
    </div>
  );
}
