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
  const agent = state.user?.role === "Sales Agent";
  if (salesModuleIds.includes(module.id))
    return (
      isAdmin() ||
      (agent &&
        [
          salesModulePrefix + "overview",
          salesModulePrefix + "reports",
        ].includes(module.id))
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
  if (moduleId === "dashboard" || moduleId === "change-password")
    return moduleId;
  if (moduleId === "project-report")
    return isAdmin() ? "project-status" : "dashboard";
  const destination =
    moduleId === "partner-management"
      ? salesModulePrefix + "overview"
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

function navigateTo(moduleId, { replace = false, selectedId = "" } = {}) {
  const activeModule = permittedModule(moduleId);
  state.active = activeModule;
  state.selectedId = activeModule === moduleId ? selectedId : "";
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
  const activeModule = permittedModule(requestedModuleFromUrl());
  if (state.active === activeModule) return;
  state.active = activeModule;
  state.selectedId = "";
  state.search = "";
  state.projectStatusFormOpen = false;
  renderApp();
}

function visibleModules() {
  if (state.user?.role === "Sales Agent")
    return modules.filter((module) => canUseModule(module));
  if (isAccount())
    return [
      "expenses",
      "report",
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
  const partnerManagedModuleIds = new Set([
    "franchise-partners",
    "franchise-partner-accounts",
    "franchise-partner-transactions",
  ]);
  const dashboardHiddenModuleIds = new Set(["promoter", "booking-cancellation"]);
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
};
