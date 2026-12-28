// Small signals shared by the live updates and the pages that load their own data.
import { useEffect, useState } from "react";
import { state } from "./state.js";

export const updateEvent = "jigyasa-data-updated";
export const requestEvent = "jigyasa-check-updates";

let writes = 0;
export const noteWrite = () => { writes += 1; };
export const writeCount = () => writes;

// Asks for the latest data at once, for example after another person's change blocked a save.
export const requestUpdate = () => globalThis.window?.dispatchEvent(new Event(requestEvent));

// Counts up when new data has arrived, for use in an effect's dependencies.
export function useUpdates() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const next = () => setCount((value) => value + 1);
    window.addEventListener(updateEvent, next);
    return () => window.removeEventListener(updateEvent, next);
  }, []);
  return count;
}

const versioned = new Set(["/api/records", "/api/operations", "/api/plot-inventory"]);

// Tells the server which copy of the record this screen was showing, so that a save cannot
// silently overwrite what somebody else saved in the meantime.
export function recordVersion(url, options) {
  if (options.method !== "POST" || !versioned.has(url)) return {};
  const body = JSON.parse(options.body || "{}");
  const id = body.id || (body.entries?.length === 1 && body.entries[0].id);
  const updatedAt = id && state.records.find((record) => record.id === id)?.updatedAt;
  return updatedAt ? { "X-Record-Version": updatedAt } : {};
}
