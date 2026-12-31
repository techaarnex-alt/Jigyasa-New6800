import { useEffect, useRef, useState } from "react";
import { emiTenures } from "./emi.js";

// Only the number of months is chosen here. The monthly dates and amounts are shown with the saved booking.
export function EmiPlan({ initial }) {
  const target = useRef(null);
  const [active, setActive] = useState(initial.paymentPlan === "Installments");

  useEffect(() => {
    const form = target.current.closest("form");
    const update = () => setActive(new FormData(form).get("paymentPlan") === "Installments");
    form.addEventListener("change", update);
    return () => form.removeEventListener("change", update);
  }, []);

  return (
    <div ref={target} className="registration-field full" hidden={!active}>
      {active && (
        <label className="registration-field">
          <span>* EMI duration</span>
          <select name="emiMonths" required defaultValue={String(initial.emiMonths || "")}>
            <option value="" disabled>
              Select months
            </option>
            {emiTenures.map((months) => (
              <option key={months} value={months}>{`${months} months`}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
