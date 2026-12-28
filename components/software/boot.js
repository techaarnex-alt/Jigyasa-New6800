import { state } from "./state.js";
import { loadDashboard } from "./screens.jsx";
import { renderLogin } from "./SessionScreens.jsx";
import { erpFetch, initializeStorage } from "../../features/local-storage/transport.js";

async function boot() {
  try {
    await initializeStorage();
    if (state.token) return loadDashboard({ restoreSession: true });
    const response = await erpFetch("/api/setup-status", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(data.error || "Could not check setup status.");
    state.setupRequired = Boolean(data.setupRequired);
    renderLogin();
  } catch (error) {
    state.setupRequired = false;
    renderLogin(error.message);
  }
}

export { boot };
