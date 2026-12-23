import { isAmountField } from "../../features/staff-operations/amount-fields.js";

const grants = new WeakMap();
const controls = new WeakMap();
const salesForms = new Set(["assignment", "refund"]);
const editEndpoints = new Set(["/api/records", "/api/operations", "/api/plot-inventory", "/api/sales-commission"]);

function targetFor(form) {
  if (salesForms.has(form.dataset.salesForm) && form.dataset.id)
    return { id: form.dataset.id, kind: "sales-assignment" };
  const id = form.querySelector('input[type="hidden"][name="id"]')?.value;
  return id ? { id, kind: "record" } : null;
}

export function amountEditToken(url, options) {
  if (!editEndpoints.has(url) || options.method !== "POST" || typeof document === "undefined") return "";
  const body = JSON.parse(options.body || "{}");
  const kind = url === "/api/sales-commission" ? "sales-assignment" : "record";
  if (kind === "sales-assignment" && !salesForms.has(body.action)) return "";
  const id = url === "/api/plot-inventory" ? body.entries?.find(entry => entry.id)?.id : body.id;
  if (!id) return "";
  for (const form of document.querySelectorAll("#app form")) {
    const grant = grants.get(form);
    if (grant?.id === id && grant.kind === kind && grant.expiresAt > Date.now()) return grant.token;
  }
  return "";
}

function syncForm(form) {
  const target = targetFor(form);
  if (!target) return null;
  const fields = [...form.querySelectorAll("input[name]")].filter(field =>
    field.type !== "hidden" && isAmountField(field.name) &&
    !field.disabled && (!field.readOnly || field.hasAttribute("data-amount-edit-field"))
  );
  if (!fields.length) return null;

  let control = controls.get(form);
  if (!control?.isConnected) {
    control = document.createElement("div");
    control.className = "amount-edit-control";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-outline btn-small";
    button.textContent = "Edit amount";
    button.addEventListener("click", () => openAmountEditor(form));
    const status = document.createElement("span");
    status.className = "hint";
    status.setAttribute("role", "status");
    control.append(button, status);
    const firstField = fields[0].closest("label, .field") || fields[0];
    firstField.before(control);
    controls.set(form, control);
  }

  const grant = grants.get(form);
  const unlocked = grant?.expiresAt > Date.now();
  for (const field of fields) {
    field.setAttribute("data-amount-edit-field", "");
    field.readOnly = !unlocked;
  }
  control.firstElementChild.disabled = unlocked;
  const message = unlocked ? "Amount editing unlocked. Save when finished." : "";
  if (control.lastElementChild.textContent !== message) control.lastElementChild.textContent = message;
  return { fields, target };
}

let currentForm = null;

export function openAmountEditor(form) {
  if (!form || !syncForm(form)) return;
  const dialog = document.getElementById("amount-edit-dialog");
  if (!dialog || dialog.open) return;
  currentForm = form;
  dialog.querySelector("form").reset();
  dialog.querySelector("[data-amount-edit-error]").textContent = "";
  dialog.showModal();
  dialog.querySelector('[name="password"]').focus();
}

export function attachAmountEditing(api, signal) {
  const app = document.getElementById("app");
  const dialog = document.getElementById("amount-edit-dialog");
  const passwordForm = dialog.querySelector("form");
  const errorLine = dialog.querySelector("[data-amount-edit-error]");
  const submit = passwordForm.querySelector('button[type="submit"]');
  const refresh = () => app.querySelectorAll("form").forEach(syncForm);
  const observer = new MutationObserver(refresh);
  observer.observe(app, { childList: true, subtree: true });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  refresh();

  dialog.querySelector("[data-close-amount-edit]").addEventListener("click", () => dialog.close(), { signal });
  dialog.addEventListener("close", () => {
    currentForm = null;
    passwordForm.reset();
  }, { signal });
  passwordForm.addEventListener("submit", async event => {
    event.preventDefault();
    const form = currentForm;
    const target = form && targetFor(form);
    if (!target || submit.disabled) return;
    const password = new FormData(passwordForm).get("password");
    errorLine.textContent = "";
    submit.disabled = true;
    try {
      const grant = await api("/api/amount-edit/unlock", {
        method: "POST",
        body: JSON.stringify({ ...target, password }),
      });
      if (!form.isConnected || currentForm !== form) return;
      grants.set(form, { ...grant, ...target });
      dialog.close();
      syncForm(form)?.fields[0].focus();
      setTimeout(() => {
        if (form.isConnected) syncForm(form);
      }, Math.max(0, grant.expiresAt - Date.now()));
    } catch (error) {
      if (currentForm === form) errorLine.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  }, { signal });
}
