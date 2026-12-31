import { formPrice, withPlc } from "./BookingPrice.jsx";
import { priceFields } from "../../features/erp-core/booking-price.js";
import { modules, state, buyerDetailsPrefix } from "./state.js";
import { api, showNotice } from "./session.js";
import { renderApp } from "./screens.jsx";
import {
  partnerFinanceData,
  partnerProfilePrefix,
  brokerageTdsPercent,
  partnerPayoutPrefix,
  partnerTransactionPrefix,
} from "./PartnerPortal.jsx";
import { moneyValue } from "./Dashboard.jsx";
import { daybookPrefix, daybookData } from "./Daybook.jsx";
import { expensePrefix } from "./Reports.jsx";
import { kisanPrefix, downloadKisanPdf } from "./LandManagement.jsx";
import { hrPrefix, hrRecords, hrData } from "./HumanResources.jsx";
import { investorPrefix } from "./Investors.jsx";
import { isAdmin } from "./navigation.js";
import { plotRecords, plotData } from "./Plots.jsx";
import { buildBatchPlots } from "./PlotManagement.jsx";
import { registrationData, registrationPrefix } from "./Registration.jsx";
import { bookingPayments, printReceipt } from "./receipt.js";
import { renderLogin } from "./SessionScreens.jsx";

async function saveRecord(kept) {
  const form = document.getElementById("recordForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const module = modules.find((item) => item.id === raw.module);
  const existing = state.records.find((record) => record.id === raw.id);
  if (module?.id === "buyers")
    raw.notes = `${buyerDetailsPrefix}${JSON.stringify({ email: raw.buyerEmail || "", source: raw.buyerSource || "", requirements: raw.notes || "" })}`;
  const status = module?.id === "buyers" ? "Buyer" : raw.status;
  let fields = raw;
  if (module?.id === "project-status" && raw.quantity !== undefined) {
    const { id, title, contact, reference, amount, notes, charges } = raw;
    const plotEntries = buildBatchPlots(raw, title.trim(), reference.trim());
    fields = {
      id, module: module.id, title, contact, reference, notes, charges,
      amount: amount || (id ? "" : raw.rate),
      plotEntries,
    };
  }
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      ...fields,
      status,
      kept: kept || existing?.kept || false,
      locked: module?.locked || existing?.locked || false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  if (result.inventoryRecords?.length) state.records.unshift(...result.inventoryRecords);
  if (module?.id === "project-status") {
    if (state.active === module.id) {
      state.selectedId = "";
      state.projectStatusFormOpen = false;
      state.search = "";
      renderApp();
    }
    const count = fields.plotEntries?.length;
    showNotice(count ? `Project saved with ${count} plot${count === 1 ? "" : "s"}.` : "Project saved.");
    return;
  }
  state.selectedId = result.record.id;
  state.search = "";
  renderApp();
  showNotice(kept ? "Record kept and saved." : "Record saved successfully.");
}

async function savePartnerProfile() {
  const form = document.getElementById("partnerProfileForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  if (raw.type === "Co-Partner" && !raw.parentPartner)
    throw new Error("Select the parent Partner for this Co-Partner.");
  const existing = state.records.find((record) => record.id === raw.id);
  const profile = {
    type: raw.type,
    parentPartner: raw.type === "Co-Partner" ? raw.parentPartner : "",
    notes: raw.notes,
    loginId:
      partnerFinanceData(existing, partnerProfilePrefix).loginId ||
      String(raw.loginId || "")
        .trim()
        .toLowerCase(),
  };
  const recordPayload = {
    id: raw.id,
    module: "franchise-partners",
    title: raw.name,
    contact: raw.contact,
    reference: raw.reference,
    amount: raw.percentage,
    status: `${raw.type} ${raw.status}`,
    notes: `${partnerProfilePrefix}${JSON.stringify(profile)}`,
    kept: existing?.kept || false,
  };
  const result = raw.id
    ? await api("/api/records", {
        method: "POST",
        body: JSON.stringify(recordPayload),
      })
    : await api("/api/partners", {
        method: "POST",
        body: JSON.stringify({
          record: recordPayload,
          username: profile.loginId,
          password: raw.initialPassword,
        }),
      });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = result.record.id;
  renderApp();
  showNotice(
    raw.id
      ? `${raw.type} profile and fixed rate saved.`
      : `${raw.type} profile and login ID “${result.user.username}” created.`,
  );
}

function updatePartnerPayout() {
  const form = document.getElementById("payoutForm");
  if (!form) return;
  const mode = form.mode.value,
    sale = moneyValue(form.saleAmount.value),
    manual = moneyValue(form.manualAmount.value);
  if (mode === "normal") {
    const rate = moneyValue(form.percentage.value);
    form.amount.value = ((sale * rate) / 100).toFixed(2);
  } else {
    form.amount.value = manual.toFixed(2);
    form.percentage.value = sale ? ((manual * 100) / sale).toFixed(4) : "0";
  }
}

function updatePartnerTransaction() {
  const form = document.getElementById("partnerTransactionForm");
  if (!form) return;
  const gross = moneyValue(form.grossAmount.value),
    rate = brokerageTdsPercent,
    tds = (gross * rate) / 100;
  form.tdsPercent.value = String(brokerageTdsPercent);
  form.tdsAmount.value = tds.toFixed(2);
  form.amount.value = (gross - tds).toFixed(2);
}

async function savePartnerPayout() {
  const form = document.getElementById("payoutForm");
  if (!form.reportValidity()) return;
  updatePartnerPayout();
  const raw = Object.fromEntries(new FormData(form)),
    existing = state.records.find((record) => record.id === raw.id);
  const notes = {
    mode: raw.mode,
    saleAmount: raw.saleAmount,
    percentage: raw.percentage,
    manualAmount: raw.manualAmount,
    notes: raw.notes,
  };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "franchise-partner-accounts",
      title: raw.title,
      contact: raw.partner,
      reference: raw.reference,
      amount: raw.amount,
      status:
        raw.mode === "manual" ? "Manual payout" : "Normal fixed percentage",
      notes: `${partnerPayoutPrefix}${JSON.stringify(notes)}`,
      kept: existing?.kept || false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = result.record.id;
  renderApp();
  showNotice("Partner payout saved with calculated percentage.");
}

async function savePartnerTransaction() {
  const form = document.getElementById("partnerTransactionForm");
  if (!form.reportValidity()) return;
  updatePartnerTransaction();
  const raw = Object.fromEntries(new FormData(form)),
    existing = state.records.find((record) => record.id === raw.id);
  raw.tdsPercent = String(brokerageTdsPercent);
  const notes = {
    mode: raw.mode,
    date: raw.date,
    grossAmount: raw.grossAmount,
    tdsPercent: raw.tdsPercent,
    tdsAmount: raw.tdsAmount,
    notes: raw.notes,
  };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "franchise-partner-transactions",
      title: raw.title,
      contact: raw.partner,
      reference: raw.reference,
      amount: raw.amount,
      status: "Paid",
      notes: `${partnerTransactionPrefix}${JSON.stringify(notes)}`,
      kept: existing?.kept || false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = result.record.id;
  renderApp();
  showNotice("Transaction saved with TDS and net payable.");
}

async function saveUserAccount() {
  const form = document.getElementById("userAccessForm");
  if (!form.reportValidity()) return;
  const result = await api("/api/users", {
    method: "POST",
    body: JSON.stringify(Object.fromEntries(new FormData(form))),
  });
  state.users.push(result.user);
  form.reset();
  renderApp();
  showNotice(`${result.user.role} login “${result.user.username}” created.`);
}

async function saveDaybook() {
  const form = document.getElementById("daybookForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  if (raw.categoryDisplay) raw.category = raw.categoryDisplay;
  const existing = state.records.find((record) => record.id === raw.id);
  const data = {
    date: raw.date,
    party: raw.party,
    amount: raw.amount,
    mode: raw.mode,
    entryType: raw.entryType,
    reference: raw.reference,
    category: raw.category,
    description: raw.description,
  };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "daybook",
      title: `${data.category} · ${data.party}`,
      contact: data.party,
      reference: data.reference,
      amount: `₹${data.amount}`,
      status: data.mode,
      notes: `${daybookPrefix}${JSON.stringify(data)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = "";
  state.daybookEntryAdd = false;
  state.daybookEntryCategory = "";
  renderApp();
  showNotice(raw.id ? "Daybook entry updated." : "Daybook entry saved.");
}

async function saveExpense() {
  const form = document.getElementById("expenseForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const existing = state.records.find((record) => record.id === raw.id);
  const data = {
    date: raw.date,
    employee: raw.employee,
    category: raw.category,
    entryType: raw.entryType,
    project: raw.project,
    workLocation: raw.project,
    travelFrom: raw.travelFrom,
    travelTo: raw.travelTo,
    vehicle: raw.vehicle,
    hotel: raw.hotel,
    amount: raw.amount,
    paymentMode: raw.paymentMode,
    reference: raw.reference,
    notes: raw.notes,
  };
  const subject = data.employee || data.project || "Expense";
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "expenses",
      title: `${data.category} · ${subject}`,
      contact: data.employee,
      reference: data.project,
      amount: `₹${data.amount}`,
      status: data.category,
      notes: `${expensePrefix}${JSON.stringify(data)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = "";
  renderApp();
  showNotice(raw.id ? "Expense updated." : "Expense saved.");
}

async function saveLekhPatr() {
  const form = document.getElementById("lekhPatrForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form)),
    existing = state.records.find((record) => record.id === raw.id);
  const data = {
    category: "Lekh-Patr",
    date: raw.date,
    plotNumber: raw.plotNumber,
    customerName: raw.customerName,
    khasraNumber: raw.khasraNumber,
    addedBy: raw.addedBy,
    party: raw.customerName,
    reference: raw.khasraNumber,
    description: raw.description,
    amount: "",
    mode: "",
    entryType: "",
  };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "daybook",
      title: `Lekh-Patr · ${raw.plotNumber}`,
      contact: raw.customerName,
      reference: raw.khasraNumber,
      amount: "",
      status: "Lekh-Patr",
      notes: `${daybookPrefix}${JSON.stringify(data)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = "";
  state.lekhPatrAdd = false;
  renderApp();
  showNotice(raw.id ? "Lekh-Patr updated." : "Lekh-Patr saved.");
}

function downloadLekhPatr(id) {
  const record = state.records.find((item) => item.id === id),
    data = daybookData(record);
  if (!record) return;
  const header = [
    "Plot Number",
    "Customer Name",
    "Khasra Number",
    "Added By",
    "Date",
    "Details",
  ];
  const values = [
    data.plotNumber,
    data.customerName,
    data.khasraNumber,
    data.addedBy,
    data.date,
    data.description,
  ];
  const quote = (value) => `"${String(value || "").replace(/"/g, '""')}"`;
  const file = new Blob(
    [[header.map(quote).join(","), values.map(quote).join(",")].join("\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `lekh-patr-${String(data.plotNumber || record.id).replace(/[^a-z0-9_-]/gi, "-")}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
  showNotice("Lekh-Patr download created.");
}

async function saveKisan(pdfWindow = null) {
  const form = document.getElementById("kisanForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  if (raw.entity === "product" && raw.kisan === "Select Kisan")
    throw new Error("Select a Kisan before adding a product.");
  const existing = state.records.find((record) => record.id === raw.id);
  const isProduct = raw.entity === "product";
  const data = { ...raw };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "kisan",
      title: isProduct ? raw.landName : raw.name,
      contact: isProduct ? raw.kisan : raw.mobile,
      reference: isProduct
        ? raw.khasra
        : [raw.state, raw.district].filter(Boolean).join(" · "),
      amount: isProduct ? `₹${raw.dealingAmount}` : "",
      status: "Active",
      notes: `${kisanPrefix}${JSON.stringify(data)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = "";
  state.kisanView = isProduct ? "view-product" : "view-kisan";
  renderApp();
  if (!isProduct && pdfWindow) downloadKisanPdf(result.record.id, pdfWindow);
  showNotice(isProduct ? "Land product saved." : "Kisan saved.");
}

async function saveKisanLedger() {
  const form = document.getElementById("kisanLedgerForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  if (raw.kisan === "Select Kisan")
    throw new Error("Select a Kisan before saving the ledger entry.");
  const { id, ...fields } = raw;
  const existing = state.records.find(record => record.id === id && record.module === "kisan");
  const data = { ...fields, entity: "ledger" };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id,
      module: "kisan",
      title: raw.kisan,
      contact: raw.mode,
      reference: raw.date,
      amount: `₹${raw.amount}`,
      status: raw.direction,
      notes: `${kisanPrefix}${JSON.stringify(data)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  state.records = [result.record, ...state.records.filter(record => record.id !== result.record.id)];
  state.selectedId = "";
  renderApp();
  showNotice(id ? "Kisan ledger entry updated." : "Kisan ledger entry saved.");
}

async function saveEmployee() {
  const form = document.getElementById("employeeForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form)),
    existing = state.records.find((record) => record.id === raw.id);
  const { initialPassword, ...employee } = raw;
  const data = { ...employee, entity: "employee" };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "hr",
      title: raw.name,
      contact: raw.mobile,
      reference: raw.designation,
      amount: `₹${raw.salary}`,
      status: "Active",
      notes: `${hrPrefix}${JSON.stringify(data)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  if (raw.loginId && initialPassword)
    await api("/api/employee-users", {
      method: "POST",
      body: JSON.stringify({
        username: raw.loginId,
        password: initialPassword,
        name: raw.name,
        employeeRecordId: result.record.id,
      }),
    });
  state.selectedId = "";
  state.hrView = "view-employee";
  renderApp();
  showNotice(raw.id ? "Employee updated." : "Employee saved.");
}

async function saveEmployeeLedger() {
  const form = document.getElementById("employeeLedgerForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  if (raw.employee === "Select employee")
    throw new Error("Select an employee before saving the ledger entry.");
  const { id, ...fields } = raw;
  const existing = state.records.find(record => record.id === id && record.module === "hr");
  const data = { ...fields, entity: "ledger" };
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id,
      module: "hr",
      title: raw.employee,
      contact: raw.paymentType,
      reference: raw.date,
      amount: `₹${raw.amount}`,
      status: "Paid",
      notes: `${hrPrefix}${JSON.stringify(data)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  state.records = [result.record, ...state.records.filter(record => record.id !== result.record.id)];
  state.selectedId = "";
  renderApp();
  showNotice(id ? "Employee ledger entry updated." : "Employee ledger entry saved.");
}

async function saveAdminTool() {
  const form = document.getElementById("adminToolForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      module: "admin",
      title: `${raw.tool} · ${raw.title}`,
      contact: raw.contact,
      reference: raw.reference,
      amount: raw.amount,
      status: raw.status,
      notes: raw.notes,
      kept: false,
      locked: false,
    }),
  });
  state.records.unshift(result.record);
  state.adminTool = "";
  renderApp();
  showNotice("Administrative action saved.");
}

async function saveInvestor() {
  const form = document.getElementById("investorForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form)),
    existing = state.records.find((record) => record.id === raw.id);
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "investor",
      title: raw.name,
      contact: raw.mobile,
      reference: raw.utrNumber,
      amount: `₹${raw.investmentAmount}`,
      status: "Invested",
      notes: `${investorPrefix}${JSON.stringify(raw)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = "";
  state.investorView = "payment-history";
  renderApp();
  showNotice(
    raw.id ? "Investor updated." : "Investor and payment details saved.",
  );
}

async function markAttendanceFromLocation() {
  if (!navigator.geolocation)
    throw new Error(
      "This browser does not support location access. Use a device browser with location enabled.",
    );
  showNotice("Getting your current location…");
  const position = await new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0,
    }),
  );
  const { latitude, longitude, accuracy } = position.coords;
  const location = `LOCATION:${latitude.toFixed(6)},${longitude.toFixed(6)};accuracy:${Math.round(accuracy)}m`;
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      module: "attendance",
      title: state.user?.name || "Employee",
      contact: state.user?.username || "",
      reference: location,
      amount: "",
      status: "Present",
      notes: `Attendance marked from current device location at ${new Date().toLocaleString("en-IN")}.`,
      kept: false,
      locked: false,
    }),
  });
  state.records.unshift(result.record);
  renderApp();
  showNotice("Present marked with your current location.");
}

async function saveAttendanceEntry() {
  const form = document.getElementById("attendanceEntryForm");
  if (!form?.reportValidity()) return;
  if (!isAdmin())
    throw new Error(
      "Only an administrator can add attendance for another employee.",
    );
  const raw = Object.fromEntries(new FormData(form));
  if (!raw.employee || raw.employee === "Select employee")
    throw new Error("Select an employee.");
  const employee = hrRecords()
    .map((record) => hrData(record))
    .find((item) => item.name === raw.employee);
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      module: "attendance",
      title: raw.employee,
      contact: employee?.loginId || "",
      reference: `Manual entry · ${raw.date}`,
      amount: "",
      status: raw.status,
      notes: `Attendance entered by administrator${raw.notes ? ` · ${raw.notes}` : ""}.`,
      kept: false,
      locked: false,
    }),
  });
  state.records.unshift(result.record);
  renderApp();
  showNotice("Attendance entry saved.");
}

async function saveRegistrationBooking(pdfWindow = null) {
  const form = document.getElementById("registrationBookingForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const { salesAssociateId, partnerRate, ratePerSqft, bookingRequestId, ...booking } = raw;
  if (!Number(raw.basicPrice)) throw new Error("Enter the rate per sq ft, so that the price can be worked out.");
  booking.block = raw.block || "";
  booking.discountCharges = [
    ...form.querySelectorAll('input[name="discountCharges"]:checked'),
  ].map((input) => input.value);
  const existing = state.records.find((record) => record.id === raw.id);
  delete booking.plcPercent;
  delete booking.developmentCharges;
  if (formPrice(raw, existing ? withPlc(registrationData(existing)) : {}, Boolean(existing)))
    Object.assign(booking, priceFields(raw));
  const linkedPlot = plotRecords().find((record) => {
    const plot = plotData(record);
    return (
      plot.project === raw.project &&
      (plot.block || "") === booking.block &&
      String(plot.number) === String(raw.plotNumber)
    );
  });
  if (!linkedPlot)
    throw new Error("Choose an available plot from the selected project.");
  const reference = [
    raw.project,
    raw.block,
    raw.plotNumber ? `Plot ${raw.plotNumber}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const amount = raw.basicPrice
    ? `₹${booking.totalPrice || raw.basicPrice}${raw.bookingAmount ? ` · booking ₹${raw.bookingAmount}` : ""}`
    : raw.bookingAmount
      ? `Booking ₹${raw.bookingAmount}`
      : "";
  const result = await api("/api/records", {
    method: "POST",
    body: JSON.stringify({
      id: raw.id,
      module: "registration",
      registrationPlotId: linkedPlot.id,
      salesAssociateId,
      partnerRate: salesAssociateId ? partnerRate : "",
      bookingRequestId,
      title: raw.name,
      contact: [raw.mobile, raw.email].filter(Boolean).join(" · "),
      reference,
      amount,
      status: existing?.status || "Booked",
      notes: `${registrationPrefix}${JSON.stringify(booking)}`,
      kept: existing?.kept || false,
      locked: false,
    }),
  });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  const plotIndex = state.records.findIndex(
    (record) => record.id === result.plotRecord.id,
  );
  if (plotIndex >= 0) state.records[plotIndex] = result.plotRecord;
  state.bookingRequest = null;
  if (bookingRequestId && salesAssociateId)
    state.bookingRequests = state.bookingRequests.filter((request) => request.id !== bookingRequestId);
  state.selectedId = result.record.id;
  state.search = "";
  renderApp();
  if (pdfWindow) {
    if (!bookingPayments(result.record).rows.some((payment) => payment.id === "")) {
      pdfWindow.close();
      showNotice("Registration saved. A payment receipt can be printed once a booking payment is recorded.");
      return;
    }
    try {
      let saved = result.record;
      if (!saved.receiptNo) {
        const receipt = await api(`/api/bookings/${encodeURIComponent(saved.id)}/booking-receipt`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        saved = receipt.record;
        const savedIndex = state.records.findIndex((record) => record.id === saved.id);
        state.records[savedIndex] = saved;
        renderApp();
      }
      printReceipt(saved, "", pdfWindow);
    } catch (error) {
      pdfWindow.close();
      showNotice(`Registration saved, but the receipt could not be printed: ${error.message} Use Receipt to try again.`, "error");
      return;
    }
  }
  showNotice(
    existing ? "Registration booking updated." : "Registration booking saved.",
  );
}

async function toggleKeep(id) {
  const result = await api(`/api/records/${encodeURIComponent(id)}/keep`, {
    method: "POST",
  });
  const index = state.records.findIndex((record) => record.id === id);
  if (index >= 0) state.records[index] = result.record;
  renderApp();
  showNotice(
    result.record.kept
      ? "Record has been kept for attention."
      : "Record is no longer marked as kept.",
  );
}

async function deleteRecord(id) {
  const record = state.records.find((item) => item.id === id);
  if (!record) return;
  if (record.locked) {
    showNotice("Protected cheque notes cannot be deleted.", "error");
    return;
  }
  if (!window.confirm(`Delete “${record.title}”? This cannot be undone.`))
    return;
  await api(`/api/records/${encodeURIComponent(id)}`, { method: "DELETE" });
  state.records = state.records.filter((item) => item.id !== id);
  if (state.active === "project-status") state.projectStatusFormOpen = false;
  state.selectedId = "";
  renderApp();
  showNotice("Record deleted.");
}

// Downloads the table of the panel that the button is in, exactly as it is filtered on screen.
function downloadTable(button) {
  const panel = button.closest(".panel");
  const table = panel?.querySelector("table");
  const text = (cell) => cell.innerText.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const heads = [...(table?.tHead?.rows[0]?.cells || [])].map((cell) => cell.textContent.trim());
  const kept = heads.map((head, index) => (/^(edit|actions?)$/i.test(head) ? -1 : index)).filter((index) => index >= 0);
  const rows = [...(table?.tBodies[0]?.rows || [])].filter((row) => !row.querySelector("td.empty"));
  if (!rows.length) {
    showNotice("There are no entries to download.", "error");
    return;
  }
  // Rows on the other pages are hidden; show them while the text is read.
  table.setAttribute("data-all-pages", "");
  const value = (raw) => {
    const amount = /^(-?)₹(-?)([\d,]+(?:\.\d+)?)$/.exec(raw);
    if (amount) return (amount[1] || amount[2] ? "-" : "") + amount[3].replaceAll(",", "");
    // Stops a spreadsheet from running a typed name as a formula.
    return `"${(/^[=+\-@]/.test(raw) ? "'" + raw : raw).replaceAll('"', '""')}"`;
  };
  const lines = rows.map((row) => {
    // A total row may join several columns, so keep its amounts under the right headings.
    const cells = [...row.cells].flatMap((cell) => [text(cell), ...Array(cell.colSpan - 1).fill("")]);
    return kept.map((index) => value(cells[index] || "")).join(",");
  });
  const title = text(panel.querySelector("h2") || button);
  table.removeAttribute("data-all-pages");
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + [kept.map((index) => value(heads[index])).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.replace(/[^\w]+/g, "-").toLowerCase()}-${new Date().toLocaleDateString("en-CA")}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showNotice(`${title} downloaded.`);
}

async function logout() {
  try {
    await api("/api/logout", { method: "POST" });
  } catch (_) {}
  state.token = "";
  state.user = null;
  state.viewAs = null;
  state.records = [];
  localStorage.removeItem("jigyasa-session");
  renderLogin("You have been logged out.");
}

export {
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
};
