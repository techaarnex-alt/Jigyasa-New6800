import { operations } from "../../features/staff-operations/operations-schema.js";
import { operationReports } from "./OperationsViews.jsx";
import { salesSections, salesModulePrefix } from "./SalesCommissionViews.jsx";

const modules = [
  {
    number: 3,
    id: "project-status",
    label: "Project Status",
    eyebrow: "PROJECT DETAILS",
    description:
      "Check project location, work status, and plot booking status.",
    titleLabel: "Project name",
    contactLabel: "Location",
    referenceLabel: "Block / plot",
    amountLabel: "Plot rate",
    statuses: [
      "Starting",
      "Booking open",
      "Registry open",
      "Ready for possession",
      "On hold",
    ],
  },
  {
    number: 4,
    id: "registration",
    label: "Registration",
    eyebrow: "REGISTRATION & BOOKING",
    description:
      "Show all plot bookings, identify plots still available to book, and enter the agreed rate manually.",
    titleLabel: "Buyer / booking name",
    contactLabel: "Buyer contact",
    referenceLabel: "Plot number / project",
    amountLabel: "Manual plot rate",
    statuses: ["Available to book", "Booked", "Registered", "On hold"],
  },
  {
    number: 5,
    id: "promoter",
    label: "Promoters",
    eyebrow: "PROMOTER NETWORK",
    description:
      "Manage promoters using either the binary system or a manual arrangement.",
    titleLabel: "Promoter name",
    contactLabel: "Promoter contact",
    referenceLabel: "Project / territory",
    amountLabel: "Commission / payment",
    statuses: ["Binary system", "Manual", "Active", "Paused"],
  },
  {
    number: 6,
    id: "daybook",
    label: "Daybook",
    eyebrow: "DAILY MONEY ENTRY",
    description:
      "Add daily cash received, payments made, cheque, UPI, and bank entries.",
    titleLabel: "Payment entry",
    contactLabel: "Received from / paid to",
    referenceLabel: "Receipt / cheque / UPI number",
    amountLabel: "Amount",
    statuses: [
      "Cash received",
      "Bank received",
      "Payment made",
      "Cheque pending",
      "Cleared",
    ],
  },
  {
    number: 7,
    id: "investor",
    label: "Investor Management",
    navLabel: "Investor Profile",
    eyebrow: "INVESTOR LEDGER",
    description:
      "Track each investor’s total investment, received payments, paid amounts, and payment dates.",
    titleLabel: "Investor name",
    contactLabel: "Investor contact",
    referenceLabel: "Investment / payment date",
    amountLabel: "Investment or payment amount",
    statuses: ["Invested", "Payment received", "Payment paid", "Follow up"],
    adminOnly: true,
  },
  {
    number: 8,
    id: "registry",
    label: "Registry",
    eyebrow: "REGISTRY DOCUMENTS",
    description:
      "Track buyer documents, registry date, final registry, and possession work.",
    titleLabel: "Buyer / registry file",
    contactLabel: "Buyer contact",
    referenceLabel: "Plot / document number",
    amountLabel: "Registry amount",
    statuses: [
      "Documents pending",
      "Ready",
      "Submitted",
      "Registered",
      "Possession pending",
    ],
  },
  {
    number: 9,
    id: "hr",
    label: "HR Management",
    navLabel: "Employees",
    eyebrow: "HUMAN RESOURCES",
    description:
      "Maintain hiring, staff, and office people-operations records.",
    titleLabel: "HR record",
    contactLabel: "Person / team",
    referenceLabel: "Role / office",
    amountLabel: "Count / value",
    statuses: ["Open", "Interviewing", "Active", "Closed"],
  },
  {
    number: 10,
    id: "attendance",
    label: "Attendance Management",
    eyebrow: "EMPLOYEE ATTENDANCE",
    description: "Mark and review attendance for every employee here.",
    titleLabel: "Employee name",
    contactLabel: "Employee ID / team",
    referenceLabel: "Attendance date",
    amountLabel: "Hours / present count",
    statuses: ["Present", "Absent", "Leave", "Half day"],
  },
  {
    number: 11,
    id: "follow-up",
    label: "Follow Up",
    eyebrow: "INTEREST FOLLOW-UP",
    description:
      "Keep contacts to call and record whether each person is interested or not.",
    titleLabel: "Follow-up task",
    contactLabel: "Buyer / contact",
    referenceLabel: "Next call date / action",
    amountLabel: "Potential value",
    statuses: [
      "Call pending",
      "Interested",
      "Not interested",
      "Follow up later",
    ],
  },
  {
    number: 12,
    id: "calls",
    label: "Calls",
    eyebrow: "CALL PLANNER",
    description: "Log planned calls, conversations, outcomes, and reschedules.",
    titleLabel: "Call subject",
    contactLabel: "Contact details",
    referenceLabel: "Date and time",
    amountLabel: "Related value",
    statuses: ["Scheduled", "Completed", "No answer", "Reschedule"],
  },
  {
    number: 13,
    id: "kisan",
    label: "Kisan",
    eyebrow: "KISAN DESK",
    description: "Restricted working records for the administrator only.",
    titleLabel: "Kisan record",
    contactLabel: "Contact / owner",
    referenceLabel: "Land / reference",
    amountLabel: "Value / area",
    statuses: ["Open", "In review", "Approved", "Closed"],
    adminOnly: true,
  },
  {
    number: 13.5,
    id: "admin",
    label: "Admin",
    eyebrow: "ADMIN PANEL",
    description:
      "Administrative controls for sites, plots, payments, masters, partners, employees, and investors.",
    titleLabel: "Administrative action",
    contactLabel: "Related person / project",
    referenceLabel: "Reference",
    amountLabel: "Amount / value",
    statuses: ["Open", "Completed", "On hold"],
    adminOnly: true,
  },
  {
    number: 13.75,
    id: "expenses",
    label: "Expenses",
    eyebrow: "EXPENSE MANAGEMENT",
    description:
      "Record employee, travel, vehicle, hotel, project, and other business expenses. Available to Account and Admin users only.",
    titleLabel: "Expense",
    contactLabel: "Employee / paid to",
    referenceLabel: "Project / work location",
    amountLabel: "Amount",
    statuses: [
      "Project expense",
      "Employee travel",
      "Vehicle / fuel",
      "Hotel / stay",
      "Office expense",
      "Other expense",
    ],
  },
  {
    number: 14,
    id: "report",
    label: "Project Income Report",
    eyebrow: "ACCOUNT",
    description:
      "Income of each project and block after company cost and partner commission.",
    titleLabel: "Report name",
    contactLabel: "Prepared by",
    referenceLabel: "Financial year / selected rate",
    amountLabel: "Headline value",
    statuses: ["Financial year", "Manual rate", "Investor monthly", "Ready"],
  },
  {
    number: 14.5,
    id: "account-summary",
    label: "Accounts Summary",
    eyebrow: "ACCOUNT",
    description: "Money in and out, client statements and dues.",
    titleLabel: "Name",
    contactLabel: "Person",
    referenceLabel: "Reference",
    amountLabel: "Amount",
    statuses: ["Open"],
  },
  {
    id: "partner-payments",
    label: "Partner Payments",
    eyebrow: "ACCOUNTS",
    description: "Review commission payable, record partner payments and open vouchers.",
  },
  {
    number: 15,
    id: "accounts",
    label: "Accounts",
    eyebrow: "ACCOUNTS",
    description:
      "Check project money, customer payments, partner payments, and daybook entries.",
    titleLabel: "Accounts entry",
    contactLabel: "Person / project",
    referenceLabel: "Receipt / project reference",
    amountLabel: "Amount",
    statuses: [
      "Project money",
      "Customer payment",
      "Partner payment",
      "Bank check",
      "Approved",
    ],
    adminOnly: true,
  },
  {
    number: 16,
    id: "notes",
    label: "Notes",
    eyebrow: "CHEQUE ALERT NOTES",
    description:
      "Keep cheque alerts and important notes in a protected, non-deletable column.",
    titleLabel: "Cheque alert / note",
    contactLabel: "Related person / bank",
    referenceLabel: "Cheque number / due date",
    amountLabel: "Cheque amount",
    statuses: ["Cheque alert", "Due", "Cleared", "Returned"],
    locked: true,
  },
  {
    number: 17,
    id: "plot-management",
    label: "Plot Management",
    eyebrow: "PLOT MANAGEMENT",
    description:
      "Manage plots by project and block, including availability, booking, registration, and hold status.",
    titleLabel: "Plot number",
    contactLabel: "Project name",
    referenceLabel: "Block / location",
    amountLabel: "Manual plot rate",
    statuses: ["Available", "Booked", "Registered", "On hold"],
  },
  {
    number: 20,
    id: "land-management",
    label: "Land Management",
    eyebrow: "LAND DETAILS",
    description:
      "Save land owner details, location, khasra number, land value, and purchase status.",
    titleLabel: "Land / property name",
    contactLabel: "Owner contact",
    referenceLabel: "Village / khasra number",
    amountLabel: "Area / land value",
    statuses: [
      "New land",
      "Checking papers",
      "Talking",
      "Purchased",
      "On hold",
    ],
  },
  {
    number: 24,
    id: "visitor-management",
    label: "Visitor Management",
    eyebrow: "VISITOR MANAGEMENT",
    description:
      "Record site and office visitors, their interests, visit dates, and follow-up needs.",
    titleLabel: "Visitor name",
    contactLabel: "Visitor phone / email",
    referenceLabel: "Visit date / project",
    amountLabel: "Interested plot / value",
    statuses: ["New", "Visited", "Follow up", "Closed"],
  },
  {
    number: 28,
    id: "pending-balance-report",
    label: "Pending Balance Report",
    eyebrow: "PENDING BALANCE",
    description:
      "Review outstanding buyer balances, payment dates, and recovery follow-ups.",
    titleLabel: "Buyer / account name",
    contactLabel: "Contact details",
    referenceLabel: "Project / payment due date",
    amountLabel: "Outstanding balance",
    statuses: ["Pending", "Part paid", "Overdue", "Cleared"],
    adminOnly: true,
  },
  {
    number: 30,
    id: "franchise-buyers",
    label: "Buyer",
    eyebrow: "FRANCHISE BUYERS",
    description:
      "Maintain buyer files created through your franchise or partner account.",
    titleLabel: "Buyer name",
    contactLabel: "Buyer phone / email",
    referenceLabel: "Interested project / plot",
    amountLabel: "Expected sale value",
    statuses: ["New", "Active", "Follow up", "Closed"],
    partnerOnly: true,
  },
  {
    number: 31,
    id: "franchise-booking",
    label: "Booking",
    eyebrow: "FRANCHISE BOOKING",
    description: "Save and track your buyer booking details.",
    titleLabel: "Buyer / booking name",
    contactLabel: "Buyer phone / email",
    referenceLabel: "Project / plot number",
    amountLabel: "Booking or sale value",
    statuses: ["Draft", "Booked", "Confirmed", "Cancelled"],
    partnerOnly: true,
  },
  {
    number: 32,
    id: "franchise-pendency",
    label: "Pendency",
    eyebrow: "FRANCHISE PENDENCY",
    description:
      "Track documents, payments, and booking tasks that still need completion.",
    titleLabel: "Buyer / pending item",
    contactLabel: "Buyer contact",
    referenceLabel: "Project / required action",
    amountLabel: "Pending amount",
    statuses: ["Pending", "Documents pending", "Payment pending", "Resolved"],
    partnerOnly: true,
  },
  {
    number: 33,
    id: "franchise-dues",
    label: "Dues (EMI / Custom)",
    eyebrow: "FRANCHISE DUES",
    description:
      "Manage EMI and custom-payment due follow-ups for your own bookings.",
    titleLabel: "Buyer / account name",
    contactLabel: "Buyer contact",
    referenceLabel: "EMI or custom due date",
    amountLabel: "Due amount",
    statuses: ["EMI", "Custom plan", "Due today", "Overdue", "Paid"],
    partnerOnly: true,
  },
  {
    number: 34,
    id: "franchise-sale-report",
    label: "Sale Report",
    eyebrow: "FRANCHISE SALES REPORT",
    description:
      "A live, read-only summary of your buyer, booking, dues, and plot-hold records.",
    titleLabel: "Report",
    contactLabel: "",
    referenceLabel: "",
    amountLabel: "",
    statuses: [],
    partnerOnly: true,
    readOnlyPartner: true,
  },
  {
    number: 35,
    id: "franchise-plot-hold",
    label: "Plot Hold",
    eyebrow: "FRANCHISE PLOT HOLD",
    description:
      "Record a temporary plot hold and the promised confirmation date.",
    titleLabel: "Buyer / hold name",
    contactLabel: "Buyer phone / email",
    referenceLabel: "Project, plot & hold-until date",
    amountLabel: "Quoted plot value",
    statuses: ["Hold requested", "On hold", "Released", "Converted to booking"],
    partnerOnly: true,
  },
  {
    number: 36,
    id: "franchise-partners",
    label: "Partners & Co-Partners",
    eyebrow: "FRANCHISE PEOPLE",
    description:
      "Register each partner or co-partner with their fixed normal commission percentage. Each person can then be selected in the payout and transaction sections.",
    titleLabel: "Partner / co-partner name",
    contactLabel: "Phone / email",
    referenceLabel: "Area, project, role or ID",
    amountLabel: "Fixed normal commission %",
    statuses: ["Partner active", "Co-partner active", "Paused", "Closed"],
    franchiseOnly: true,
  },
  {
    number: 37,
    id: "franchise-partner-accounts",
    label: "Partner Account & Payout",
    eyebrow: "PARTNER PAYOUTS",
    description:
      "Register each sale with the partner's fixed normal percentage or an administrator-approved manual payout.",
    titleLabel: "Sale / payout description",
    contactLabel: "Partner",
    referenceLabel: "Project / plot / sale reference",
    amountLabel: "Payout amount",
    statuses: ["Normal fixed percentage", "Manual payout"],
    franchiseOnly: true,
  },
  {
    number: 38,
    id: "franchise-partner-transactions",
    label: "Partner Transactions",
    eyebrow: "PARTNER TRANSACTIONS",
    description:
      "Record payments to partners with payment mode, TDS and exact net payable amount.",
    titleLabel: "Transaction description",
    contactLabel: "Partner",
    referenceLabel: "Receipt / cheque / UTR",
    amountLabel: "Payment amount",
    statuses: ["Pending payment", "Part paid", "Paid"],
    franchiseOnly: true,
  },
];

for (const [id, config] of Object.entries({
  ...operations,
  ...operationReports,
})) {
  // Vehicle pages are switched off. Entries saved earlier stay in the data and in the accounts.
  if (id === "vehicle-ledger") continue;
  modules.push({
    id,
    label: config.label,
    description: config.description,
    adminOnly: id !== "attendance-request" && id !== "customer-management",
  });
}

const salesModuleIds = Object.keys(salesSections).map(
  (section) => salesModulePrefix + section,
);

for (const [section, label] of Object.entries(salesSections))
  modules.push({ id: salesModulePrefix + section, label });

const buyerDetailsPrefix = "BUYER_DETAILS:";

const employeeModuleIds = new Set([
  "customer-management",
  "project-status",
  "attendance",
  "attendance-request",
]);

const franchiseModuleIds = new Set([
  "franchise-buyers",
  "franchise-booking",
  "project-status",
  "franchise-pendency",
  "franchise-dues",
  "franchise-sale-report",
  "franchise-plot-hold",
]);

const partnerModuleIds = new Set([
  "franchise-buyers",
  "project-status",
  "franchise-pendency",
  "franchise-dues",
  "franchise-sale-report",
]);

const franchiseModuleOrder = [
  "franchise-buyers",
  "franchise-booking",
  "project-status",
  "franchise-pendency",
  "franchise-dues",
  "franchise-sale-report",
  "franchise-plot-hold",
];

const partnerModuleOrder = [
  "franchise-buyers",
  "project-status",
  "franchise-pendency",
  "franchise-dues",
  "franchise-sale-report",
];

const accountModuleIds = new Set([
  "account-summary",
  "expenses",
  "registration",
  "daybook",
  "registry",
  "plot-management",
  "land-management",
  "franchise-partner-accounts",
]);

const moduleGroups = [
  {
    label: "Buyers",
    moduleIds: ["customer-ledger", "customer-management", "booking-cancellation"],
    keepGroup: true,
    opensFirst: true, // clicking the heading opens the first page too
  },
  {
    label: "Plot Management",
    moduleIds: ["project-status", "plot-management", "registry"],
  },
  { label: "Registration", moduleIds: ["registration"] },
  {
    label: "Account",
    moduleIds: ["daybook", "expenses", "accounts", "account-summary", "partner-payments", "report", "pending-balance-report", "notes"],
  },
  { label: "Partner Management", moduleIds: salesModuleIds },
  {
    label: "HR Management",
    moduleIds: [
      "hr",
      "attendance",
      "attendance-request",
      "task-management",
      "visitor-management",
      "follow-up",
      "calls",
    ],
    subgroups: [
      { label: "Drivers", moduleIds: ["driver-management", "driver-ledger"] },
    ],
  },
  { label: "Land Management", moduleIds: ["land-management", "kisan"] },
  {
    label: "Investor Management",
    moduleIds: ["investor", "investor-fund-ledger"],
  },
];

const operationsGroups = [
  { label: "Leads", moduleIds: ["crm", "lead-enquiries", "lead-subscribers"] },
];

const state = {
  token: localStorage.getItem("jigyasa-session") || "",
  user: null,
  viewAs: null,
  users: [],
  loginRole: "Administrator",
  setupRequired: false,
  records: [],
  activity: [],
  bookingRequests: [], // sent by partners, waiting for the administrator
  bookingRequest: null, // the one that fills the Registration form now
  active: "dashboard",
  search: "",
  selectedId: "",
  partnerPayoutMode: "normal",
  plotView: "overview",
  plotSearch: "",
  plotContext: { project: "", block: "" },
  partnerView: "overview",
  partnerFilter: {
    searchType: "All",
    query: "",
    partner: "",
    from: "",
    to: "",
  },
  daybookView: "today-entry",
  accountView: "overview",
  daybookEntryAdd: false,
  daybookFilter: {
    from: "",
    to: "",
    query: "",
    searchType: "All",
    partner: "All",
    project: "All",
  },
  hrView: "hr-profile",
  investorView: "investor-profile",
  kisanView: "add-kisan",
  lekhPatrAdd: false,
  lekhPatrFilter: { searchType: "All", query: "", from: "", to: "" },
  adminTool: "",
};

export {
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
  buyerDetailsPrefix,
};
