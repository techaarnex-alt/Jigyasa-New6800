const field = (name, label, options = {}) => ({ name, label, ...options });
const title = label => field("title", label, { required:true, max:140 });
const contact = label => field("contact", label, { type:"tel", max:160 });
const reference = (label, options = {}) => field("reference", label, { max:160, ...options });
const date = label => field("date", label, { type:"date", required:true });
const amount = field("amount", "Amount (₹)", { type:"number", required:true });
const notes = field("description", "Notes", { type:"textarea", max:500 });

const ledger = (subject, module, statuses) => ({
  fields:[title("Entry description"), reference(subject, { link:module, required:true }), date("Entry date"), amount,
    field("receipt", "Receipt / transaction reference", { max:120 }), notes],
  statuses
});

export const operations = {
  "driver-management": {
    label:"Driver Management",
    description:"Maintain driver details and driving licence records.",
    fields:[title("Driver name"), contact("Mobile number"), reference("Driving licence number", { required:true }),
      field("licenceExpiry", "Licence expiry", { type:"date" }), field("vehicle", "Assigned vehicle", { link:"vehicle-management" }), notes],
    statuses:["Active", "Inactive"]
  },
  "driver-ledger": {
    label:"Driver Ledger",
    description:"Record driver payments and advances.",
    ...ledger("Driver", "driver-management", ["Payment", "Advance", "Reimbursement"])
  },
  "vehicle-ledger": {
    label:"Vehicle Ledger",
    description:"Record expenses against saved vehicles.",
    ...ledger("Vehicle", "vehicle-management", ["Fuel", "Maintenance", "Insurance", "Other expense"])
  },
  crm: {
    label:"Lead Management",
    description:"Record enquiries from prospective buyers and track the next follow-up.",
    fields:[title("Lead name"), contact("Mobile number"), field("email", "Email", { type:"email", max:160 }),
      reference("Interested project"), field("source", "Enquiry source", { max:120 }),
      field("followUp", "Next follow-up", { type:"date" }), notes],
    statuses:["New", "Contacted", "Follow up", "Converted", "Closed"],
    importable:true
  },
  "lead-subscribers": {
    label:"Subscribers",
    description:"Record subscriber details and consent status.",
    fields:[title("Subscriber name"), field("contact", "Email", { type:"email", max:160, required:true }),
      reference("Consent source", { required:true }), date("Consent recorded on"), notes],
    statuses:["Subscribed", "Unsubscribed"]
  },
  "customer-management": {
    label:"Buyer Management",
    description:"Maintain buyer profiles and contact details.",
    fields:[title("Buyer name"), contact("Mobile number"), field("email", "Email", { type:"email", max:160 }),
      reference("Buyer reference"), field("address", "Address", { type:"textarea", max:350 }), notes],
    statuses:["Active", "Inactive"]
  },
  "task-management": {
    label:"Task Management",
    description:"Assign office tasks, set due dates, and track completion.",
    fields:[title("Task title"), reference("Assigned employee", { link:"hr", required:true }), date("Due date"), notes],
    statuses:["Open", "In progress", "Completed", "Cancelled"]
  },
  "attendance-request": {
    label:"Attendance Requests",
    description:"Submit an attendance correction for review.",
    fields:[date("Attendance date"), field("description", "Reason for correction", { type:"textarea", max:500, required:true })],
    statuses:["Pending", "Approved", "Rejected"]
  },
  "investor-fund-ledger": {
    label:"Investment Fund Ledger",
    description:"Record funds received, principal returned, and interest paid.",
    ...ledger("Investor", "investor", ["Funds received", "Principal returned", "Interest paid"])
  }
};

export const operationsPrefix = "OPERATIONS:";

export function isOperationLink(record, module) {
  if (record.module !== module) return false;
  const prefix = "HR_EMPLOYEE:";
  if (module !== "hr" || !record.notes?.startsWith(prefix)) return true;
  try { return JSON.parse(record.notes.slice(prefix.length))?.entity === "employee"; } catch { return false; }
}

export function validateOperation(module, values) {
  const definition = Object.hasOwn(operations, module) && operations[module];
  if (!definition) throw new Error("This form is unavailable.");
  const data = {};
  for (const item of definition.fields) {
    const value = String(values[item.name] ?? "").trim();
    if (!value && item.required) throw new Error(item.label + " is required.");
    if (item.max && value.length > item.max) throw new Error(item.label + " must be " + item.max + " characters or fewer.");
    if (value && item.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error(item.label + " is invalid.");
    if (value && item.type === "date") {
      const parsed = new Date(value);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== value) {
        throw new Error(item.label + " is invalid.");
      }
    }
    if (value && item.type === "number" && (!/^\d{1,10}(?:\.\d{1,2})?$/.test(value) || Number(value) <= 0)) {
      throw new Error(item.label + " must be a positive value with up to two decimal places.");
    }
    data[item.name] = value;
  }
  const status = String(values.status ?? definition.statuses[0]);
  if (!definition.statuses.includes(status)) throw new Error("Choose a valid status.");
  return { ...data, status };
}
