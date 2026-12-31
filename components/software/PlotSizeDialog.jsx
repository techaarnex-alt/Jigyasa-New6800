import { useEffect, useRef, useState } from "react";
import { updateEvent } from "./liveSignals.js";
import { canUseModule } from "./navigation.js";
import { plotSides } from "./PlotCards.jsx";
import { displayMoney, plotArea, plotData, plotFinancials } from "./Plots.jsx";
import { areaOfSides, checkedSize, resizedPlot } from "./plotSize.js";
import { refreshRegistrationPicker } from "./registrationControls.jsx";
import { renderApp } from "./screens.jsx";
import { api, showNotice } from "./session.js";
import { modules, state } from "./state.js";

const openEvent = "staff:edit-plot-size";

export const openPlotSize = (id) => window.dispatchEvent(new CustomEvent(openEvent, { detail: id }));

export function EditSizeButton({ id }) {
  if (!id || !canUseModule(modules.find((item) => item.id === "plot-management"))) return null;
  return (
    <button type="button" className="btn btn-outline btn-small plot-size-button" data-action="plot-size" data-id={id}>
      Edit size
    </button>
  );
}

const post = (entry, token) =>
  api("/api/plot-inventory", {
    method: "POST",
    body: JSON.stringify({ entries: [entry] }),
    ...(token ? { headers: { "X-Amount-Edit-Token": token } } : {}),
  });

function showSaved(record) {
  const index = state.records.findIndex((item) => item.id === record.id);
  if (index >= 0) state.records[index] = record;
  // A booking being filled in keeps everything typed so far.
  const booking = document.getElementById("registrationBookingForm");
  if (booking) refreshRegistrationPicker(booking);
  else renderApp({ keep: true });
  window.dispatchEvent(new Event(updateEvent));
}

export function PlotSizeDialog() {
  const dialog = useRef(null);
  const [record, setRecord] = useState(null);
  const [size, setSize] = useState({ width: "", height: "", area: "" });
  const [password, setPassword] = useState("");
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const open = ({ detail: id }) => {
      const found = state.records.find((item) => item.id === id && item.module === "plot-management");
      if (!found) return showNotice("This plot could not be found.", "error");
      const plot = plotData(found);
      setRecord(found);
      setSize({ width: String(plot.width || ""), height: String(plot.height || ""), area: String(plotArea(plot) || "") });
      setPassword("");
      setLocked(false);
      setError("");
      if (!dialog.current.open) dialog.current.showModal();
    };
    window.addEventListener(openEvent, open);
    return () => window.removeEventListener(openEvent, open);
  }, []);

  const change = ({ target: { name, value } }) =>
    setSize((old) => {
      const next = { ...old, [name]: value };
      if (name !== "area") next.area = String(areaOfSides(next.width, next.height) || next.area);
      return next;
    });

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const entry = resizedPlot(record, checkedSize(size));
      const token = locked
        ? (await api("/api/amount-edit/unlock", {
            method: "POST",
            body: JSON.stringify({ id: record.id, kind: "record", password }),
          })).token
        : "";
      const { records } = await post(entry, token);
      dialog.current.close();
      showSaved(records[0]);
      showNotice(`Size of plot ${entry.number} updated.`);
    } catch (failure) {
      if (failure.status === 423) setLocked(true);
      else setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  const plot = record ? plotData(record) : {};
  const before = plotFinancials(plot).saleValue;
  const after = plotFinancials({ ...plot, ...size }).saleValue;
  const field = (label, name, extra) => (
    <label className="field">
      <span>{label}</span>
      <input name={name} type="number" min="0" step="any" value={size[name]} onChange={change} {...extra} />
    </label>
  );
  return (
    <dialog ref={dialog} className="amount-edit-dialog plot-size-dialog" aria-labelledby="plot-size-title">
      <form onSubmit={save}>
        <h2 id="plot-size-title">Edit plot size</h2>
        <p className="hint">
          {[plot.project, plot.block, "Plot " + plot.number, plotSides(plot)].filter(Boolean).join(" · ")}
        </p>
        <div className="plot-size-fields">
          {field("Width (ft)", "width")}
          {field("Height (ft)", "height")}
        </div>
        {field("Area (sq ft)", "area", { required: true })}
        <p className="hint">Area is width × height. For an irregular plot, type its actual area.</p>
        {(before > 0 || after > 0) && (
          <p className="plot-size-price">
            Plot price: {displayMoney(before)}{after !== before && <> → <strong>{displayMoney(after)}</strong></>}
          </p>
        )}
        {plot.registrationId && after !== before && (
          <p className="hint">This plot is booked. The price saved on the booking stays the same; change it in Registration if needed.</p>
        )}
        {locked && (
          <label className="field">
            <span>Edit password (this changes the plot price)</span>
            <input type="password" autoComplete="off" maxLength="512" required autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
        )}
        <p className="login-error" role="alert">{error}</p>
        <div className="action-row">
          <button type="button" className="btn btn-outline" onClick={() => dialog.current.close()}>Cancel</button>
          <button type="submit" className="btn btn-gold" disabled={busy}>Save size</button>
        </div>
      </form>
    </dialog>
  );
}
