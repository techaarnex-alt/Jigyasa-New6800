import SalesCommission from "./SalesCommission.jsx";
import { lazy, Suspense } from "react";
const PartnerBusinessPortal = lazy(() => import("./PartnerBusinessPortal.jsx"));
import { modules, state, salesModuleIds } from "./state.js";
import { renderScreen } from "./surface.js";
import { PasswordPage } from "./ProjectStatus.jsx";
import {
  canUseModule,
  isAdmin,
  permittedModule,
  requestedModuleFromUrl,
  navigateTo,
} from "./navigation.js";
import { salesModulePrefix, salesSections } from "./SalesCommissionViews.jsx";
import { StaffLayout } from "./Layout.jsx";
import { BackupPage } from "./BackupPage.jsx";
import { asText } from "./viewProps.jsx";
import { api, showNotice } from "./session.js";
import { Dashboard } from "./HomeScreens.jsx";
import { Module } from "./Records.jsx";
import { boot } from "./boot.js";
import { renderLogin } from "./SessionScreens.jsx";

function renderApp({ keep = false } = {}) {
  const module = modules.find((item) => item.id === state.active);
  if (state.active === "change-password") {
    renderScreen(<PasswordPage />, { keep });
    return;
  }
  if (state.active === "backup-restore" && isAdmin()) {
    renderScreen(<BackupPage />, { keep });
    return;
  }
  const salesSection =
    state.active === "partner-payments" && canUseModule(module)
      ? "payments"
      : salesModuleIds.includes(state.active) && canUseModule(module)
      ? state.active.slice(salesModulePrefix.length)
      : state.user?.role === "Sales Agent"
        ? "overview"
        : "";
  if (salesSection) {
    const title =
      state.user?.role === "Sales Agent" && salesSection === "overview"
        ? "Sales Partner Dashboard"
        : state.active === "partner-payments" ? "Partner Payments" : salesSections[salesSection];
    renderScreen(
      <StaffLayout>
        <section className="page-head">
          <div>
            <div className="eyebrow">{state.user?.role === "Sales Agent" ? "PARTNER PORTAL" : state.active === "partner-payments" ? "ACCOUNTS" : "PARTNER MANAGEMENT"}</div>
            <h1>{asText(title)}</h1>
          </div>
        </section>
        {state.user?.role === "Sales Agent" || salesSection === "portal-control" ? <Suspense fallback={<div className="panel panel-body" role="status">Loading partner portal…</div>}><PartnerBusinessPortal section={state.user?.role === "Sales Agent" && salesSection === "reports" ? "earnings" : salesSection} admin={isAdmin()} api={api} notify={showNotice} /></Suspense> : <SalesCommission
          section={salesSection}
          admin={isAdmin()}
          selectedPartnerId={salesSection === "agents" ? state.selectedId : ""}
          api={api}
          notify={showNotice}
        />}
      </StaffLayout>,
      { keep },
    );
    return;
  }
  if (state.active !== "dashboard" && !canUseModule(module)) {
    state.active = "dashboard";
    state.selectedId = "";
  }
  renderScreen(
    state.active === "dashboard" ? <Dashboard /> : <Module module={module} />,
    { keep },
  );
}

async function loadDashboard({ restoreSession = false } = {}) {
  state.active = "dashboard";
  state.viewAs = null;
  state.bookingRequest = null;
  state.selectedId = "";
  state.search = "";
  renderScreen(
    <div className="login-wrap">
      <div className="login-card">
        <div className="eyebrow">LOADING SOFTWARE</div>
        <h2>Opening your dashboard</h2>
        <p>Your latest saved records are being loaded.</p>
      </div>
    </div>,
  );
  try {
    const result = await api(
      "/api/records",
      {},
      { redirectOnUnauthorized: false },
    );
    state.records = result.records;
    state.activity = result.activity || [];
    state.bookingRequests = result.bookingRequests || [];
    state.user = result.user;
    state.users = isAdmin()
      ? (await api("/api/users", {}, { redirectOnUnauthorized: false })).users
      : [];
    state.active = permittedModule(requestedModuleFromUrl());
    if (state.active !== requestedModuleFromUrl())
      navigateTo(state.active, { replace: true });
    renderApp();
  } catch (error) {
    state.token = "";
    state.user = null;
    localStorage.removeItem("jigyasa-session");
    if (error.status === 401 && restoreSession) return boot();
    renderLogin(
      error.status === 401
        ? error.message
        : `The dashboard could not be loaded. ${error.message}`,
    );
  }
}

export { renderApp, loadDashboard };
