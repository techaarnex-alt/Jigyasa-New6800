import { state } from "./state.js";
import { loadDashboard } from "./screens.jsx";
import { renderLogin } from "./SessionScreens.jsx";

async function boot() {
  if (state.token) return loadDashboard({ restoreSession: true });
  try {
    const response = await fetch("/api/setup-status", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(data.error || "Could not check setup status.");
    state.setupRequired = Boolean(data.setupRequired);
    renderLogin();
  } catch (error) {
    renderLogin(`The local server is unavailable. ${error.message}`);
  }
}

export { boot };
