import { useEffect, useState } from "react";
import { api } from "./session.js";

export function RegistrationAssociate({ bookingId, partnerId = "" }) {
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
        disabled={!options || Boolean(options.assigned)}
      >
        {options?.assigned ? (
          <option>
            {options.assigned.name} ({options.assigned.id})
          </option>
        ) : (
          <>
            <option value="">
              {error || (!options ? "Loading partners…" : "No partner")}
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
  );
}
