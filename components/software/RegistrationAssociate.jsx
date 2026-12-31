import { useEffect, useRef, useState } from "react";
import { bookingPrice, partnerShare } from "../../features/erp-core/booking-price.js";
import { findPlot } from "./BookingPrice.jsx";
import { rupees } from "./emi.js";
import { plotArea } from "./Plots.jsx";
import { api } from "./session.js";

// The partner's commission for this plot in rupees per sq ft, with its percentage shown beside it.
function PartnerRate({ initial }) {
  const target = useRef(null);
  const [values, setValues] = useState({});

  useEffect(() => {
    const form = target.current.closest("form");
    const read = () => setValues(Object.fromEntries(new FormData(form)));
    read();
    form.addEventListener("input", read);
    return () => form.removeEventListener("input", read);
  }, []);

  const plot = values.project ? findPlot(values) : null;
  const area = plot ? plotArea(plot) : 0;
  const { basic, plc } = bookingPrice({ ...initial, ...values });
  const share = partnerShare({ perSqft: values.partnerRate, area, basic, plc });
  let help = "Leave blank to use the partner's usual percentage.";
  if (Number(values.partnerRate) > 0) {
    if (!plot) help = "Select a plot to work out the percentage.";
    else if (!area) help = "This plot has no size saved. Add its size to use a rate per sq ft.";
    else if (!basic) help = "Enter the plot's rate to work out the percentage.";
    else
      help = (
        <>
          {`${rupees(values.partnerRate)} × ${area.toLocaleString("en-IN")} sq ft = ${rupees(share.total)} · `}
          <b>{`${share.percent}%`}</b>
          {` of ${rupees(share.base)}${plc ? " (basic price + PLC)" : ""}`}
        </>
      );
  }
  return (
    <label ref={target} className="registration-field full partner-rate">
      <span>Partner commission (₹ per sq ft)</span>
      <input name="partnerRate" type="number" min="0" step="0.01" placeholder="For example 25" />
      <small className="field-help" aria-live="polite">{help}</small>
    </label>
  );
}

export function RegistrationAssociate({ bookingId, partnerId = "", initial = {} }) {
  const [partner, setPartner] = useState(partnerId);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const query = bookingId
      ? "?" + new URLSearchParams({ booking: bookingId })
      : "";
    api("/api/registration-associates" + query, { signal: controller.signal })
      .then(setOptions)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [bookingId]);

  return (
    <div className="full registration-partner">
    <label
      className="registration-field full"
      htmlFor="registration-sales-associate"
    >
      <span>Sales Partner</span>
      <select
        id="registration-sales-associate"
        name="salesAssociateId"
        key={options ? "ready" : "loading"}
        defaultValue={partnerId}
        onChange={(event) => setPartner(event.target.value)}
        disabled={!options || Boolean(options.assigned)}
      >
        {options?.assigned ? (
          <option>
            {options.assigned.name} ({options.assigned.id})
          </option>
        ) : (
          <>
            <option value="">
              {error || (!options ? "Loading partners…" : "By company")}
            </option>
            {options?.agents.map((associate) => (
              <option value={associate.id} key={associate.id}>
                {associate.name} ({associate.id})
              </option>
            ))}
          </>
        )}
      </select>
      <small className="field-help">
        {options?.assigned
          ? "Manage this assignment in Partner Management."
          : "Commission rates and approvals are managed in Partner Management."}
      </small>
    </label>
    {partner && options && !options.assigned && <PartnerRate initial={initial} />}
    </div>
  );
}
