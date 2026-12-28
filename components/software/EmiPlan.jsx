import { formPrice } from "./BookingPrice.jsx";
import { useEffect, useRef, useState } from "react";
import { emiSchedule, emiTenures, monthName, rupees } from "./emi.js";

const watched = ["paymentPlan", "basicPrice", "plcPercent", "developmentCharges", "bookingAmount", "bookingDate", "emiMonths"];

export function EmiPlan({ initial, existing }) {
  const target = useRef(null);
  const [values, setValues] = useState(() =>
    Object.fromEntries(watched.map((name) => [name, String(initial[name] || "")])),
  );

  // Follow the booking form as it is typed into.
  useEffect(() => {
    const form = target.current.closest("form");
    const update = () => {
      const data = new FormData(form);
      setValues((previous) =>
        Object.fromEntries(watched.map((name) => [name, data.has(name) ? String(data.get(name)) : previous[name]])),
      );
    };
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    return () => {
      form.removeEventListener("input", update);
      form.removeEventListener("change", update);
    };
  }, []);

  const active = values.paymentPlan === "Installments";
  const plan = active ? emiSchedule({ ...values, totalPrice: formPrice(values, initial, existing)?.total }) : null;
  return (
    <div ref={target} className="registration-field full" hidden={!active}>
      {active && (
        <>
          <label className="registration-field">
            <span>* EMI duration</span>
            <select name="emiMonths" required defaultValue={values.emiMonths}>
              <option value="" disabled>
                Select months
              </option>
              {emiTenures.map((months) => (
                <option key={months} value={months}>{`${months} months`}</option>
              ))}
            </select>
          </label>
          {plan ? (
            <>
              <p className="registration-inventory-note">
                <strong>{`${rupees(plan.monthly)} per month for ${plan.months} months`}</strong>
                {` · Balance ${rupees(plan.total)} (total price minus booking amount), no interest`}
              </p>
              <div className="emi-table">
                <table>
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>Month</th>
                      <th>EMI</th>
                      <th>Balance left</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.rows.map((row) => (
                      <tr key={row.number}>
                        <td>{row.number}</td>
                        <td>{monthName(row.due)}</td>
                        <td>{rupees(row.amount)}</td>
                        <td>{rupees(row.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="registration-inventory-note">
              Enter the basic price and booking amount, then choose the months to see the EMI plan.
            </p>
          )}
        </>
      )}
    </div>
  );
}
