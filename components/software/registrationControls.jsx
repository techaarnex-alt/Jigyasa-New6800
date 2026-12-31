import { plotChosenEvent } from "./BookingPrice.jsx";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  registrationBlockOptions,
  registrationPlotPicker,
} from "./Registration.jsx";
import { replaceOptions } from "./viewProps.jsx";

const pickerEvent = "staff:registration-plot-picker";

export function RegistrationPicker({ initial }) {
  const target = useRef(null);
  const [data, setData] = useState(initial);

  useEffect(() => {
    const form = target.current.closest("form");
    const update = (event) => flushSync(() => setData(event.detail));
    form.addEventListener(pickerEvent, update);
    return () => form.removeEventListener(pickerEvent, update);
  }, []);

  return (
    <div ref={target} className="registration-picker-container">
      {registrationPlotPicker(data)}
    </div>
  );
}

// Shows a plot's new size and price without clearing the booking being filled in.
export function refreshRegistrationPicker(form) {
  const { project, block, plotNumber } = Object.fromEntries(new FormData(form));
  form.dispatchEvent(new CustomEvent(pickerEvent, { detail: { project, block, plotNumber } }));
  form.dispatchEvent(new Event(plotChosenEvent));
}

export function updateRegistrationPicker(form, project, block) {
  if (block === null) {
    const select = form.querySelector("[data-registration-block]");
    replaceOptions(select, registrationBlockOptions(project));
    block = select.value;
  }
  form.dispatchEvent(
    new CustomEvent(pickerEvent, {
      detail: { project, block, plotNumber: "" },
    }),
  );
  form.dispatchEvent(new Event(plotChosenEvent));
}
