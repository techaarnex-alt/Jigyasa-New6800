import { plotChosenEvent } from "./BookingPrice.jsx";
import { syncNavigationFromUrl, navigateTo, openPartnerAccount, closePartnerAccount } from "./navigation.js";
import { erpFetch } from "../../features/local-storage/transport.js";
import { state, modules } from "./state.js";
import { renderApp, loadDashboard } from "./screens.jsx";
import { openAmountEditor } from "./amountEditing.js";
import { openPlotSize } from "./PlotSizeDialog.jsx";
import { api, showNotice } from "./session.js";
import { readOperationsWorkbook } from "../../features/staff-operations/spreadsheet.js";
import { parseOperationsCsv } from "./OperationsViews.jsx";
import {
  saveRecord,
  savePartnerProfile,
  savePartnerPayout,
  savePartnerTransaction,
  saveDaybook,
  saveExpense,
  saveLekhPatr,
  saveKisan,
  saveKisanLedger,
  saveEmployee,
  saveEmployeeLedger,
  saveAttendanceEntry,
  saveAdminTool,
  saveUserAccount,
  saveInvestor,
  saveRegistrationBooking,
  updatePartnerPayout,
  deleteRecord,
  downloadLekhPatr,
  markAttendanceFromLocation,
  toggleKeep,
  downloadTable,
  logout,
  updatePartnerTransaction,
} from "./recordActions.js";
import { moneyValue, formatMoney } from "./Dashboard.jsx";
import {
  savePlotProject,
  savePlotBlock,
  savePlots,
  updatePlotArea,
  updatePlotFinancials,
  refreshPlotBlockOptions,
  refreshPartnerCommission,
} from "./PlotManagement.jsx";
import { savePartner } from "./Partners.jsx";
import { salesModulePrefix } from "./SalesCommissionViews.jsx";
import {
  downloadAllotmentLetter,
  downloadRegistrationPdf,
  downloadPaymentNoc,
} from "./documents.js";
import { downloadPartnerTransactionPdf } from "./PartnerPortal.jsx";
import { downloadKisanPdf } from "./LandManagement.jsx";
import { daybookData } from "./Daybook.jsx";
import { plotData } from "./Plots.jsx";
import { updateRegistrationPicker } from "./registrationControls.jsx";

function attachEvents(signal) {
  window.addEventListener("popstate", syncNavigationFromUrl, { signal });
  window.addEventListener("hashchange", syncNavigationFromUrl, { signal });
  document.addEventListener(
    "submit",
    async (event) => {
      const formId = event.target?.getAttribute?.("id") || "";
      if (formId === "projectStatusSearch") {
        event.preventDefault();
        state.search = String(
          new FormData(event.target).get("query") || "",
        ).trim();
        renderApp();
        return;
      }
      if (formId === "operationsReportFilter") {
        event.preventDefault();
        state.operationsBooking = new FormData(event.target).get("booking");
        renderApp();
        return;
      }
      if (
        formId === "operationsRecordForm" ||
        formId === "operationsImportForm"
      ) {
        event.preventDefault();
        const form = event.target;
        const submit = form.querySelector("button[type=submit]");
        const feedback = form.querySelector("[data-form-result]");
        if (submit.disabled || !form.reportValidity()) return;
        const values = Object.fromEntries(new FormData(form));
        const active = state.active;
        feedback.textContent = "";
        submit.disabled = true;
        try {
          if (formId === "operationsRecordForm") {
            const { id, module, ...fields } = values;
            const { record } = await api("/api/operations", {
              method: "POST",
              body: JSON.stringify({ id, module, values: fields }),
            });
            state.records = [
              record,
              ...state.records.filter((item) => item.id !== record.id),
            ];
            if (state.active === active) {
              state.selectedId = "";
              renderApp();
            }
            showNotice("Record saved.");
          } else {
            const extension = values.file.name.toLowerCase().split(".").pop();
            if (!["xlsx", "csv"].includes(extension))
              throw new Error("Choose an .xlsx or .csv file.");
            if (values.file.size > 1_000_000)
              throw new Error("Choose a workbook of 1 MB or smaller.");
            const rows =
              extension === "xlsx"
                ? await readOperationsWorkbook(values.file)
                : parseOperationsCsv(await values.file.text());
            const { records, skipped } = await api("/api/operations/import", {
              method: "POST",
              body: JSON.stringify({ module: values.module, rows }),
            });
            state.records.unshift(...records);
            if (state.active === active) renderApp();
            showNotice(
              `Imported ${records.length} record(s). Skipped ${skipped} duplicate(s).`,
            );
          }
        } catch (error) {
          feedback.textContent = error.message;
          showNotice(error.message, "error");
        } finally {
          submit.disabled = false;
        }
        return;
      }
      if (formId === "setupForm") {
        event.preventDefault();
        const form = event.target;
        if (!form.reportValidity()) return;
        const error = document.getElementById("setupError");
        const button = form.querySelector("button[type=submit]");
        const payload = Object.fromEntries(new FormData(form));
        if (payload.password !== payload.confirmPassword) {
          error.textContent = "Passwords do not match.";
          return;
        }
        error.textContent = "";
        button.disabled = true;
        button.textContent = "Creating account…";
        try {
          const response = await erpFetch("/api/setup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok)
            throw new Error(
              data.error || "Could not create the administrator account.",
            );
          state.setupRequired = false;
          state.token = data.token;
          state.user = data.user;
          localStorage.setItem("jigyasa-session", state.token);
          await loadDashboard();
        } catch (setupError) {
          error.textContent = setupError.message;
          button.disabled = false;
          button.textContent = "Create administrator account";
        }
      }
      if (formId === "loginForm") {
        event.preventDefault();
        const form = event.target;
        const error = document.getElementById("loginError");
        const button = form.querySelector("button[type=submit]");
        error.textContent = "";
        button.disabled = true;
        button.textContent = "Signing in…";
        try {
          const payload = Object.fromEntries(new FormData(form));
          state.loginRole = payload.accessType || "Administrator";
          const result = await erpFetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = await result.json();
          if (!result.ok) throw new Error(data.error || "Could not sign in.");
          state.token = data.token;
          state.user = data.user;
          state.active = "dashboard";
          state.selectedId = "";
          state.search = "";
          localStorage.setItem("jigyasa-session", state.token);
          await loadDashboard();
        } catch (errorMessage) {
          error.textContent = errorMessage.message;
          button.disabled = false;
          button.textContent = "Login";
        }
      }
      if (formId === "recordForm") {
        event.preventDefault();
        try {
          await saveRecord(false);
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "partnerProfileForm") {
        event.preventDefault();
        try {
          await savePartnerProfile();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "payoutForm") {
        event.preventDefault();
        try {
          await savePartnerPayout();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "partnerTransactionForm") {
        event.preventDefault();
        try {
          await savePartnerTransaction();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "daybookForm") {
        event.preventDefault();
        try {
          await saveDaybook();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "expenseForm") {
        event.preventDefault();
        try {
          await saveExpense();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "daybookFilterForm") {
        event.preventDefault();
        state.daybookFilter = {
          ...state.daybookFilter,
          ...Object.fromEntries(new FormData(event.target)),
        };
        renderApp();
      }
      if (formId === "registryCalculatorForm") {
        event.preventDefault();
        const raw = Object.fromEntries(new FormData(event.target));
        const base = Math.max(
          moneyValue(raw.sellPrice),
          moneyValue(raw.governmentValue),
        );
        const result =
          base * 0.07 + moneyValue(raw.onlineFee) + moneyValue(raw.advocateFee);
        const output = document.getElementById("registryCalculatorResult");
        if (output)
          output.textContent = `Estimated registry amount: ${formatMoney(result)} (based on 7% of the higher plot value, plus fees).`;
      }
      if (formId === "lekhPatrForm") {
        event.preventDefault();
        try {
          await saveLekhPatr();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "lekhPatrSearchForm") {
        event.preventDefault();
        state.lekhPatrFilter = Object.fromEntries(new FormData(event.target));
        renderApp();
      }
      if (formId === "kisanForm") {
        event.preventDefault();
        const isKisanProfile =
          new FormData(event.target).get("entity") === "kisan";
        const pdfWindow = isKisanProfile
          ? window.open("", "_blank", "width=860,height=760")
          : null;
        try {
          await saveKisan(pdfWindow);
        } catch (error) {
          pdfWindow?.close();
          showNotice(error.message, "error");
        }
      }
      if (formId === "kisanLedgerForm") {
        event.preventDefault();
        try {
          await saveKisanLedger();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "employeeForm") {
        event.preventDefault();
        try {
          await saveEmployee();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "employeeLedgerForm") {
        event.preventDefault();
        try {
          await saveEmployeeLedger();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "attendanceEntryForm") {
        event.preventDefault();
        try {
          await saveAttendanceEntry();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "adminToolForm") {
        event.preventDefault();
        try {
          await saveAdminTool();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "userAccessForm") {
        event.preventDefault();
        try {
          await saveUserAccount();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "investorForm") {
        event.preventDefault();
        try {
          await saveInvestor();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "registrationBookingForm") {
        event.preventDefault();
        const pdfWindow = window.open("", "_blank", "width=860,height=760");
        try {
          await saveRegistrationBooking(pdfWindow);
        } catch (error) {
          pdfWindow?.close();
          showNotice(error.message, "error");
        }
      }
      if (formId === "plotProjectForm") {
        event.preventDefault();
        try {
          await savePlotProject();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "plotBlockForm") {
        event.preventDefault();
        try {
          await savePlotBlock();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "plotForm") {
        event.preventDefault();
        try {
          await savePlots();
        } catch (error) {
          // A new size or rate changes the plot price: ask for the edit password here.
          if (error.status === 423) return openAmountEditor(event.target);
          showNotice(error.message, "error");
        }
      }
      if (formId === "partnerForm") {
        event.preventDefault();
        try {
          await savePartner();
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
      if (formId === "passwordForm") {
        event.preventDefault();
        try {
          const result = await api("/api/password", {
            method: "POST",
            body: JSON.stringify(
              Object.fromEntries(new FormData(event.target)),
            ),
          });
          if (result.ok) {
            event.target.reset();
            if (state.user?.role === "Sales Agent") {
              state.user.mustChangePassword = false;
              navigateTo(salesModulePrefix + "overview", { replace: true });
            }
            showNotice("Password changed successfully.");
          }
        } catch (error) {
          showNotice(error.message, "error");
        }
      }
    },
    { signal },
  );
  document.addEventListener(
    "toggle",
    (event) => {
      const openedMenu = event.target;
      if (!openedMenu.matches(".module-menu") || !openedMenu.open) return;
      document.querySelectorAll(".module-menu[open]").forEach((menu) => {
        if (menu !== openedMenu) menu.open = false;
      });
    },
    { signal, capture: true },
  );
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (
        event.target.closest(".module-menu") ||
        event.target.closest(".app-shell")
      )
        return;
      document.querySelectorAll(".module-menu[open]").forEach((menu) => {
        menu.open = false;
      });
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape") return;
      document.querySelectorAll(".module-menu[open]").forEach((menu) => {
        menu.open = false;
      });
    },
    { signal },
  );
  document.addEventListener(
    "click",
    async (event) => {
      const action = event.target.closest("[data-action]");
      const plotButton = event.target.closest("[data-registration-plot]");
      if (plotButton && !plotButton.disabled) {
        const form = document.getElementById("registrationBookingForm");
        if (form) {
          form.querySelector('[name="plotNumber"]').value =
            plotButton.dataset.registrationPlot;
          form
            .querySelectorAll("[data-registration-plot]")
            .forEach((button) =>
              button.classList.toggle("selected", button === plotButton),
            );
          form.dispatchEvent(new Event(plotChosenEvent));
        }
        return;
      }
      if (!action) return;
      const type = action.dataset.action;
      try {
        if (type === "toggle-password") {
          const input = action.parentElement.querySelector("input");
          const showPassword = input.type === "password";
          input.type = showPassword ? "text" : "password";
          action.setAttribute(
            "aria-label",
            showPassword ? "Hide password" : "Show password",
          );
          action.setAttribute("aria-pressed", String(showPassword));
        }
        if (type === "switch") {
          // A sidebar heading that opens a page must stay expanded.
          const menu = action.matches("summary") ? action.parentElement : null;
          if (menu) event.preventDefault();
          navigateTo(action.dataset.module);
          if (menu) menu.open = true;
        }
        if (type === "project-status-reset") {
          state.search = "";
          renderApp();
          document.querySelector("#projectStatusSearch input")?.focus();
        }
        if (
          type === "project-status-add" ||
          type === "project-status-edit" ||
          type === "project-status-cancel"
        ) {
          state.selectedId =
            type === "project-status-edit" ? action.dataset.id : "";
          state.projectStatusFormOpen = type !== "project-status-cancel";
          renderApp();
          document
            .querySelector(
              state.projectStatusFormOpen
                ? '#recordForm [name="title"]'
                : '[data-action="project-status-add"]',
            )
            ?.focus();
        }
        if (type === "operations-edit" || type === "operations-clear") {
          state.selectedId =
            type === "operations-edit" ? action.dataset.id : "";
          renderApp();
          document
            .querySelector("#operationsRecordForm")
            ?.scrollIntoView({ behavior: "instant", block: "nearest" });
          document
            .querySelector(
              "#operationsRecordForm :is(input:not([type=hidden]), select, textarea)",
            )
            ?.focus({ preventScroll: true });
        }
        if (type === "payout-mode") {
          state.partnerPayoutMode =
            action.dataset.mode === "manual" ? "manual" : "normal";
          renderApp();
          setTimeout(updatePartnerPayout, 0);
        }
        if (type === "edit") {
          state.selectedId = action.dataset.id;
          renderApp();
          document.getElementById("title")?.focus();
        }
        if (type === "edit-registration" || type === "edit-registration-amount") {
          state.bookingRequest = null;
          if (state.active === "registration") {
            state.selectedId = action.dataset.id;
            renderApp();
          } else {
            navigateTo("registration", { selectedId: action.dataset.id });
          }
          if (type === "edit-registration-amount")
            openAmountEditor(document.getElementById("registrationBookingForm"));
          else document.getElementById("registration-name")?.focus();
        }
        if (type === "edit-ledger-amount" || type === "clear-ledger-edit") {
          state.selectedId = type === "edit-ledger-amount" ? action.dataset.id : "";
          renderApp();
          if (state.selectedId) openAmountEditor(document.getElementById(action.dataset.form));
        }
        if (type === "allotment-letter")
          downloadAllotmentLetter(action.dataset.id);
        if (type === "registration-pdf")
          downloadRegistrationPdf(action.dataset.id);
        if (type === "payment-noc") downloadPaymentNoc(action.dataset.id);
        if (type === "partner-transaction-pdf")
          downloadPartnerTransactionPdf(action.dataset.id);
        if (type === "kisan-pdf") downloadKisanPdf(action.dataset.id);
        if (type === "new-record") {
          state.selectedId = "";
          state.search = "";
          renderApp();
          document.getElementById("title")?.focus();
        }
        if (type === "new-registration") {
          state.bookingRequest = null;
          state.selectedId = "";
          state.search = "";
          renderApp();
          document.getElementById("registration-name")?.focus();
        }
        if (type === "daybook-view") {
          state.daybookView = action.dataset.view || "today-entry";
          state.selectedId = "";
          state.daybookEntryAdd = false;
          state.lekhPatrAdd = false;
          renderApp();
        }
        if (type === "daybook-edit") {
          state.selectedId = action.dataset.id;
          state.daybookView = "today-entry";
          state.daybookEntryAdd = true;
          state.daybookEntryCategory = "";
          renderApp();
        }
        if (type === "daybook-reset") {
          state.selectedId = "";
          renderApp();
        }
        if (type === "expense-edit") {
          state.selectedId = action.dataset.id;
          renderApp();
        }
        if (type === "expense-reset") {
          state.selectedId = "";
          renderApp();
        }
        if (type === "daybook-new-entry") {
          state.selectedId = "";
          state.daybookEntryAdd = true;
          state.daybookEntryCategory = action.dataset.category || "Today Entry";
          state.daybookEntryType = action.dataset.entryType || "";
          renderApp();
        }
        if (type === "daybook-filter-reset") {
          state.daybookFilter = {
            from: "",
            to: "",
            query: "",
            searchType: "All",
            partner: "All",
            project: "All",
          };
          renderApp();
        }
        if (type === "daybook-filter-all") {
          state.daybookFilter = {
            from: "",
            to: "",
            query: "",
            searchType: "All",
            partner: "All",
            project: "All",
          };
          renderApp();
        }
        if (type === "daybook-print") window.print();
        if (type === "lekh-new") {
          state.selectedId = "";
          state.lekhPatrAdd = true;
          renderApp();
        }
        if (type === "lekh-edit") {
          state.selectedId = action.dataset.id;
          state.lekhPatrAdd = true;
          renderApp();
        }
        if (type === "lekh-cancel") {
          state.selectedId = "";
          state.lekhPatrAdd = false;
          renderApp();
        }
        if (type === "lekh-delete") await deleteRecord(action.dataset.id);
        if (type === "lekh-print") window.print();
        if (type === "lekh-download") downloadLekhPatr(action.dataset.id);
        if (type === "lekh-details") {
          const data = daybookData(
            state.records.find((record) => record.id === action.dataset.id),
          );
          showNotice(
            `${data.plotNumber || "Lekh-Patr"}: ${data.description || "No additional details."}`,
          );
        }
        if (type === "kisan-view") {
          state.kisanView = action.dataset.view || "add-kisan";
          state.selectedId = "";
          renderApp();
        }
        if (type === "kisan-edit") {
          state.selectedId = action.dataset.id;
          state.kisanView = action.dataset.view;
          renderApp();
        }
        if (type === "kisan-reset") {
          state.selectedId = "";
          renderApp();
        }
        if (type === "hr-view") {
          state.hrView = action.dataset.view || "hr-profile";
          state.selectedId = "";
          renderApp();
        }
        if (type === "hr-edit") {
          state.selectedId = action.dataset.id;
          state.hrView = "add-employee";
          renderApp();
        }
        if (type === "hr-reset") {
          state.selectedId = "";
          renderApp();
        }
        if (type === "attendance-locate") await markAttendanceFromLocation();
        if (type === "admin-tool") {
          state.adminTool = action.dataset.tool || "";
          renderApp();
        }
        if (type === "admin-home") {
          state.adminTool = "";
          renderApp();
        }
        if (type === "investor-view") {
          state.investorView = action.dataset.view || "investor-profile";
          state.selectedId = "";
          renderApp();
        }
        if (type === "investor-edit") {
          state.selectedId = action.dataset.id;
          state.investorView = "investor-profile";
          renderApp();
        }
        if (type === "investor-reset") {
          state.selectedId = "";
          renderApp();
        }
        if (type === "keep") await toggleKeep(action.dataset.id);
        if (type === "keep-form") await saveRecord(true);
        if (type === "delete-form") await deleteRecord(state.selectedId);
        if (type === "plot-view") {
          state.plotView = action.dataset.view || "overview";
          state.selectedId = "";
          state.search = "";
          state.plotSearch = action.dataset.search || "";
          state.plotContext = {
            project: action.dataset.project || "",
            block: action.dataset.block || "",
          };
          state.partnerFilter = {
            searchType: "All",
            query: "",
            partner: "",
            from: "",
            to: "",
          };
          renderApp();
        }
        if (type === "plot-size") openPlotSize(action.dataset.id);
        if (type === "plot-edit") {
          const record = state.records.find(
            (item) => item.id === action.dataset.id,
          );
          const data = plotData(record);
          state.selectedId = action.dataset.id;
          state.plotContext = {
            project: data.project || data.name || "",
            block: data.block || "",
          };
          state.plotView =
            action.dataset.entity === "project"
              ? "add-project"
              : action.dataset.entity === "block"
                ? "add-block"
                : "add-plot";
          renderApp();
        }
        if (type === "plot-reset") {
          state.selectedId = "";
          state.plotContext = { project: "", block: "" };
          renderApp();
        }
        if (type === "plot-list-search") renderApp();
        if (type === "plot-list-reset") {
          state.plotSearch = "";
          renderApp();
        }
        if (type === "partner-view") {
          state.partnerView = action.dataset.view || "overview";
          state.selectedId = "";
          state.partnerFilter = {
            searchType: "All",
            query: "",
            partner: action.dataset.partner || "",
            from: "",
            to: "",
          };
          renderApp();
        }
        if (type === "partner-edit") {
          state.selectedId = action.dataset.id;
          state.partnerView = "add-partner";
          renderApp();
        }
        if (type === "partner-reset") {
          state.selectedId = "";
          renderApp();
        }
        if (type === "partner-filter-apply") renderApp();
        if (type === "partner-filter-reset") {
          state.partnerFilter = {
            searchType: "All",
            query: "",
            partner: "",
            from: "",
            to: "",
          };
          renderApp();
        }
        if (type === "partner-filter-all") {
          state.partnerFilter = {
            searchType: "All",
            query: "",
            partner: "",
            from: "",
            to: "",
          };
          renderApp();
        }
        if (type === "delete-partner") await deleteRecord(state.selectedId);
        if (type === "delete-plot-entity") await deleteRecord(state.selectedId);
        if (type === "download") downloadTable(action);
        if (type === "open-partner-account") {
          action.disabled = true;
          try {
            await openPartnerAccount(action.dataset.id, api);
          } finally {
            action.disabled = false;
          }
        }
        if (type === "close-partner-account") closePartnerAccount();
        if (type === "logout") await logout();
      } catch (error) {
        showNotice(error.message, "error");
      }
    },
    { signal },
  );
  document.addEventListener(
    "input",
    (event) => {
      if (
        event.target.matches(
          "[data-payout-sale], [data-payout-rate], [data-payout-manual]",
        )
      )
        updatePartnerPayout();
      if (
        event.target.matches("[data-transaction-gross], [data-transaction-tds]")
      )
        updatePartnerTransaction();
      if (event.target.matches("[data-search]")) {
        state.search = event.target.value;
        const module = modules.find((item) => item.id === state.active);
        if (module) renderApp();
      }
      if (event.target.matches("[data-plot-list-search]"))
        state.plotSearch = event.target.value;
      if (event.target.matches("[data-partner-filter]"))
        state.partnerFilter[event.target.dataset.partnerFilter] =
          event.target.value;
      if (event.target.matches("[data-plot-size]"))
        updatePlotArea(event.target.closest("form"));
      if (event.target.matches("[data-plot-finance-input]"))
        updatePlotFinancials(event.target.closest("form"), event.target);
    },
    { signal },
  );
  document.addEventListener(
    "change",
    (event) => {
      if (event.target.matches("#payoutPartner")) {
        const rate = event.target.selectedOptions[0]?.dataset.rate;
        const form = event.target.closest("form");
        if (rate && !form.percentage.value) form.percentage.value = rate;
        updatePartnerPayout();
      }
      if (event.target.matches('input[name="accessType"]'))
        state.loginRole = event.target.value;
      if (event.target.matches("[data-plot-project-control]"))
        refreshPlotBlockOptions(event.target.value);
      if (event.target.matches("[data-registration-project]")) {
        const form = event.target.closest("form");
        form.querySelector('[name="plotNumber"]').value = "";
        updateRegistrationPicker(form, event.target.value, null);
      }
      if (event.target.matches("[data-registration-block]")) {
        const form = event.target.closest("form"),
          project = form.querySelector("[data-registration-project]").value;
        form.querySelector('[name="plotNumber"]').value = "";
        updateRegistrationPicker(form, project, event.target.value);
      }
      if (event.target.matches("[data-partner-filter]"))
        state.partnerFilter[event.target.dataset.partnerFilter] =
          event.target.value;
      if (event.target.matches("[data-plot-size]"))
        updatePlotArea(event.target.closest("form"));
      if (event.target.matches("[data-plot-finance-input]"))
        updatePlotFinancials(event.target.closest("form"), event.target);
      if (event.target.matches("[data-plot-partner-control]"))
        refreshPartnerCommission(event.target);
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (event) => {
      const toggle =
        event.key === "Escape" && document.getElementById("navToggle");
      if (toggle?.checked) {
        toggle.checked = false;
        toggle.focus({ preventScroll: true });
      }
    },
    { signal },
  );
}

export { attachEvents };
