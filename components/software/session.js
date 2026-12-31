import { renderNotice } from "./surface.js";
import { state } from "./state.js";
import { renderLogin } from "./SessionScreens.jsx";
import { amountEditToken } from "./amountEditing.js";
import { partnerRequest } from "./partnerView.js";
import { noteWrite, recordVersion, requestUpdate } from "./liveSignals.js";
import { erpFetch } from "../../features/local-storage/transport.js";

function esc(value) {
  return String(value ?? "").replace(
    /[&<>'"]/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        char
      ],
  );
}

function initials(name) {
  return String(name || "JI")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function roleLabel(role) {
  return role === "Sales Agent" ? "Sales Partner" : role;
}

function showNotice(message, type = "success") {
  renderNotice(message, type);
}

async function api(url, options = {}, { redirectOnUnauthorized = true } = {}) {
  url = partnerRequest(url, options);
  const amountToken = amountEditToken(url, options);
  if (options.method && options.method !== "GET") noteWrite();
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    ...(amountToken ? { "X-Amount-Edit-Token": amountToken } : {}),
    ...recordVersion(url, options),
    ...(options.headers || {}),
  };
  const response = await erpFetch(url, { ...options, headers });
  const result = await response.json().catch(() => ({}));
  if (response.status === 401) {
    const message = result.error || "Please sign in to continue.";
    if (redirectOnUnauthorized) {
      state.token = "";
      state.user = null;
      state.viewAs = null;
      localStorage.removeItem("jigyasa-session");
      renderLogin(message);
    }
    throw Object.assign(new Error(message), { status: 401 });
  }
  if (response.status === 409) requestUpdate();
  if (!response.ok)
    throw Object.assign(new Error(result.error || "That action could not be completed."), { status: response.status });
  return result;
}

export { esc, initials, roleLabel, showNotice, api };
