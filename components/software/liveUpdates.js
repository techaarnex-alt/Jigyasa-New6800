// Keeps an open screen up to date with what is saved on other devices.
import { storageMode } from "../../features/local-storage/transport.js";
import { requestEvent, updateEvent, writeCount } from "./liveSignals.js";
import { isAdmin } from "./navigation.js";
import { viewingPartner } from "./partnerView.js";
import { renderApp } from "./screens.jsx";
import { api, showNotice } from "./session.js";
import { state } from "./state.js";

const every = 5000;
const quiet = { redirectOnUnauthorized: false };

export function attachLiveUpdates(signal) {
  let version = "";
  let token = "";
  let busy = false;
  let form = null;

  // A form that somebody is filling in is left alone until it is saved or closed.
  const typing = (event) => {
    const target = event.target.closest?.("form");
    if (event.isTrusted && target?.closest(".main, dialog") && !/search|filter/i.test(`${target.id} ${target.getAttribute("role")}`)) form = target;
  };
  document.addEventListener("input", typing, { signal });
  document.addEventListener("change", typing, { signal });
  document.addEventListener("reset", (event) => { if (event.target === form) form = null; }, { signal });

  async function check({ force = false } = {}) {
    // The partner portal reloads by itself.
    if (busy || !state.token || !state.user || document.hidden || viewingPartner() || state.user.role === "Sales Agent") return;
    busy = true;
    try {
      if (token !== state.token) version = "";
      token = state.token;
      const latest = (await api("/api/changes", {}, quiet)).version;
      if (latest === version || (form?.isConnected && !force)) return;
      const writes = writeCount();
      const [result, users] = await Promise.all([
        api("/api/records", {}, quiet),
        isAdmin() ? api("/api/users", {}, quiet) : { users: [] },
      ]);
      // Something was saved or typed here meanwhile: this copy may be old already, so try again later.
      if (writes !== writeCount() || token !== state.token || viewingPartner() || (form?.isConnected && !force)) return;
      const requests = result.bookingRequests || [];
      const changed = JSON.stringify([state.records, state.users, state.bookingRequests]) !== JSON.stringify([result.records, users.users, requests]);
      const arrived = requests.filter((item) => !state.bookingRequests.some((known) => known.id === item.id));
      const first = !version;
      version = latest;
      state.activity = result.activity || [];
      if (changed) {
        state.records = result.records;
        state.users = users.users;
        state.bookingRequests = requests;
        renderApp({ keep: true });
      }
      if (arrived.length) showNotice(`New booking request from ${arrived[0].agentName}: ${arrived[0].name}, Plot ${arrived[0].plotNumber}. Open Registration.`);
      if (!first || changed) window.dispatchEvent(new Event(updateEvent));
    } catch {
      // No connection just now; the next check tries again.
    } finally {
      busy = false;
    }
  }

  const timer = setInterval(() => storageMode === "server" && check(), every);
  signal.addEventListener("abort", () => clearInterval(timer));
  window.addEventListener("focus", () => check(), { signal });
  document.addEventListener("visibilitychange", () => check(), { signal });
  window.addEventListener(requestEvent, () => check({ force: true }), { signal });
}
