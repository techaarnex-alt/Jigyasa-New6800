// Opens a saved record on the page where it is kept, with its form filled in.
import { daybookData } from "./Daybook.jsx";
import { hrData } from "./HumanResources.jsx";
import { kisanData } from "./LandManagement.jsx";
import { canUseModule, navigateTo } from "./navigation.js";
import { plotData } from "./Plots.jsx";
import { renderApp } from "./screens.jsx";
import { modules, state } from "./state.js";

const pageOf = (record) => (record.module === "buyers" ? "customer-management" : record.module);

export const canOpenRecord = (record) =>
  // The income report works itself out; entries once typed there have no form of their own.
  record.module !== "report" && canUseModule(modules.find((module) => module.id === pageOf(record)));

export function openRecord(record) {
  const page = pageOf(record);
  if (page === "plot-management") {
    const plot = plotData(record);
    state.plotContext = { project: plot.project || plot.name || "", block: plot.block || "" };
    state.plotView = { project: "add-project", block: "add-block" }[plot.entity] || "add-plot";
  }
  if (page === "daybook") {
    const letter = daybookData(record).category === "Lekh-Patr";
    state.daybookView = letter ? "lekh-patr" : "today-entry";
    state.lekhPatrAdd = letter;
    state.daybookEntryAdd = !letter;
    state.daybookEntryCategory = "";
  }
  if (page === "hr") state.hrView = hrData(record).entity === "ledger" ? "employee-ledger" : "add-employee";
  if (page === "kisan")
    state.kisanView = { product: "add-product", ledger: "kisan-ledger" }[kisanData(record).entity] || "add-kisan";
  if (page === "investor") state.investorView = "investor-profile";
  navigateTo(page, { selectedId: record.id });
  if (page === "project-status") {
    state.projectStatusFormOpen = true;
    renderApp();
  }
  window.scrollTo(0, 0);
  // Bring the filled form into view on pages where it is not at the top.
  setTimeout(() => {
    const id = [...document.querySelectorAll('form input[name="id"]')].find((input) => input.value === record.id);
    const top = id?.form.getBoundingClientRect().top;
    if (top > window.innerHeight * 0.6) window.scrollTo(0, top - 100);
  }, 50);
}
