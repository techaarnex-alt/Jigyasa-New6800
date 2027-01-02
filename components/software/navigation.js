import {
  state,
  salesModuleIds,
  accountModuleIds,
  partnerModuleIds,
  franchiseModuleIds,
  employeeModuleIds,
  modules,
  partnerModuleOrder,
  franchiseModuleOrder,
  moduleGroups,
  operationsGroups,
} from "./state.js";
import { salesModulePrefix } from "./SalesCommissionViews.jsx";
import { renderApp } from "./screens.jsx";
import { leavePartner, partnerAccountUrl, showPartner, viewingPartner } from "./partnerView.js";
import portalConfig from "../../features/sales-commission/partner-portal.json";

function isAdmin() {
  return /admin/i.test(String(state.user?.role || ""));
}

function isPartner() {
  return /franchise|partner/i.test(String(state.user?.role || ""));
}

function isIndividualPartner() {
  return /partner/i.test(String(state.user?.role || ""));
}

function isAccount() {
  return /account/i.test(String(state.user?.role || ""));
}

function canUseModule(module) {
  if (!module) return false;
  if (module.id === "partner-payments") return isAdmin();
  const agent = state.user?.role === "Sales Agent";
  if (salesModuleIds.includes(module.id))
    return (
      (isAdmin() && !Object.keys(portalConfig.sections).some(section => module.id === salesModulePrefix + section)) ||
      (agent &&
        (module.id === salesModulePrefix + "overview" ||
          module.id === salesModulePrefix + "reports" && (state.user.permissions == null || state.user.permissions.includes("earnings")) ||
          Object.keys(portalConfig.sections).some(section => module.id === salesModulePrefix + section && (state.user.permissions == null || state.user.permissions.includes(section)))))
    );
  if (agent) return false;
  if (isAdmin()) return true;
  if (isAccount()) return accountModuleIds.has(module.id);
  if (isPartner())
    return (isIndividualPartner() ? partnerModuleIds : franchiseModuleIds).has(
      module.id,
    );
  return employeeModuleIds.has(module.id);
}

function canEditModule(module) {
  return (
    canUseModule(module) &&
    !(
      isPartner() &&
      (module.id === "project-status" || module.id === "franchise-sale-report")
    )
  );
}

function requestedModuleFromUrl() {
  return (
    decodeURIComponent(window.location.hash.slice(1)).trim().toLowerCase() ||
    "dashboard"
  );
}

function permittedModule(moduleId) {
  // The password page belongs to whoever is signed in, not the partner on screen.
  if (moduleId === "change-password" && viewingPartner()) return "dashboard";
  if (moduleId === "dashboard" || moduleId === "change-password")
    return moduleId;
  if (moduleId === "backup-restore") return isAdmin() ? moduleId : "dashboard";
  if (moduleId === "project-report")
    return isAdmin() ? "project-status" : "dashboard";
  const destination =
    moduleId === "partner-management"
      ? salesModulePrefix + "overview"
      : moduleId === salesModulePrefix + "commissions"
        ? salesModulePrefix + "payments"
      : moduleId === "buyers"
        ? ["customer-ledger", "customer-management"].find((id) =>
            canUseModule(modules.find((item) => item.id === id)),
          )
        : moduleId === "booking-cancellation"
          ? "customer-ledger"
          : moduleId;
  const module = modules.find((item) => item.id === destination);
  return module && canUseModule(module) ? destination : "dashboard";
}

function navigateTo(moduleId, { replace = false, selectedId = "", request = null } = {}) {
  const activeModule = permittedModule(moduleId);
  state.active = activeModule;
  state.selectedId = activeModule === moduleId ? selectedId : "";
  state.bookingRequest = request;
  state.search = "";
  state.projectStatusFormOpen = false;
  const targetHash =
    activeModule === "dashboard" ? "" : `#${encodeURIComponent(activeModule)}`;
  if (window.location.hash !== targetHash) {
    window.history[replace ? "replaceState" : "pushState"](
      null,
      "",
      targetHash || window.location.pathname,
    );
  }
  renderApp();
}

function syncNavigationFromUrl() {
  if (!state.user) return;
  const requested = requestedModuleFromUrl();
  // Browser Back to an admin page closes the partner's account.
  const left = viewingPartner() && permittedModule(requested) !== requested;
  if (left) leavePartner();
  const activeModule = permittedModule(requested);
  if (state.active === activeModule && !left) return;
  state.active = activeModule;
  state.selectedId = "";
  state.bookingRequest = null;
  state.search = "";
  state.projectStatusFormOpen = false;
  renderApp();
}

async function openPartnerAccount(id, api) {
  if (!isAdmin()) return;
  const data = await api(partnerAccountUrl(id));
  if (!isAdmin()) return;
  showPartner(data.agents[0], data.portal.permissions, state.active);
  navigateTo("dashboard");
  window.scrollTo(0, 0);
}

function closePartnerAccount({ commission = false } = {}) {
  if (!viewingPartner()) return;
  const { agentId } = state.viewAs;
  const returnTo = leavePartner();
  if (commission) navigateTo(salesModulePrefix + "agents", { selectedId: agentId });
  else navigateTo(returnTo);
}

function visibleModules() {
  if (state.user?.role === "Sales Agent")
    return modules.filter((module) => canUseModule(module));
  if (isAccount())
    return [
      "expenses",
      "registration",
      "daybook",
      "account-summary",
      "registry",
      "plot-management",
      "land-management",
      "franchise-partner-accounts",
    ]
      .map((id) => modules.find((module) => module.id === id))
      .filter(Boolean);
  if (isPartner())
    return (isIndividualPartner() ? partnerModuleOrder : franchiseModuleOrder)
      .map((id) => modules.find((module) => module.id === id))
      .filter(Boolean);
  return modules.filter(
    (module) => canUseModule(module) && !module.partnerOnly,
  );
}

function navigationItems() {
  if (state.user?.role === "Sales Agent") return visibleModules().filter(module => !["sales-commission-overview", "sales-commission-reports"].includes(module.id)).map(module => ({ type: "module", module }));
  const partnerManagedModuleIds = new Set([
    "franchise-partners",
    "franchise-partner-accounts",
    "franchise-partner-transactions",
  ]);
  const dashboardHiddenModuleIds = new Set(["promoter", "booking-cancellation"]);
  // Accounts Summary > Dues works this out by itself; the page stays only for entries typed in earlier.
  if (!state.records.some((record) => record.module === "pending-balance-report"))
    dashboardHiddenModuleIds.add("pending-balance-report");
  const hiddenManagedModuleIds = isAccount()
    ? new Set(["franchise-partners", "franchise-partner-transactions"])
    : partnerManagedModuleIds;
  const available = visibleModules().filter(
    (module) =>
      !dashboardHiddenModuleIds.has(module.id) &&
      !hiddenManagedModuleIds.has(module.id),
  );
  const groupedModuleIds = new Set(
    moduleGroups.flatMap((group) => [
      ...group.moduleIds,
      ...(group.subgroups || []).flatMap((subgroup) => subgroup.moduleIds),
    ]),
  );
  const resolveGroup = (group) => ({
    ...group,
    modules: group.moduleIds
      .map((id) => available.find((module) => module.id === id))
      .filter(Boolean),
    subgroups: (group.subgroups || [])
      .map(resolveGroup)
      .filter((subgroup) => subgroup.modules.length),
  });
  const groups = moduleGroups
    .map(resolveGroup)
    .filter((group) => group.modules.length || group.subgroups.length);
  const operationsGroupIds = new Set(
    operationsGroups.flatMap((group) => group.moduleIds),
  );
  const ungrouped = available
    .filter(
      (module) =>
        !groupedModuleIds.has(module.id) && !operationsGroupIds.has(module.id),
    )
    .map((module) => ({ type: "module", module }));
  const addedGroups = operationsGroups
    .map(resolveGroup)
    .filter((group) => group.modules.length)
    .map((group) => ({ type: "group", ...group }));
  return [
    ...groups.map((group) =>
      group.modules.length === 1 && !group.subgroups.length && !group.keepGroup
        ? { type: "module", module: group.modules[0] }
        : { type: "group", ...group },
    ),
    ...ungrouped,
    ...addedGroups,
  ];
}

export {
  navigationItems,
  isAccount,
  isPartner,
  isAdmin,
  isIndividualPartner,
  visibleModules,
  canEditModule,
  canUseModule,
  permittedModule,
  requestedModuleFromUrl,
  navigateTo,
  syncNavigationFromUrl,
  openPartnerAccount,
  closePartnerAccount,
};
