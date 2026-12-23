import { BuyerLedger } from "./BuyerLedger.jsx";
import {
  asText,
  staffChild,
  staffList,
  StaffSelect,
  staffText,
  staffAttributes,
} from "./viewProps.jsx";
import { esc } from "./session.js";
import { state } from "./state.js";
import { shortDate } from "./Dashboard.jsx";
import {
  operationsTable,
  formatOperationsMoney,
  renderOperations,
} from "./OperationsViews.jsx";
import {
  todayInputValue,
} from "./Registration.jsx";
import { plotRecords, plotData, normalizePlotStatus } from "./Plots.jsx";
import { isAdmin } from "./navigation.js";
import { StaffLayout } from "./Layout.jsx";

function OperationsPage({ module }) {
  const renderRows = (rows) =>
    rows.map((row) => (
      <tr>
        {staffChild(
          staffList(row.map((value) => <td>{asText(value ?? "—")}</td>)),
        )}
      </tr>
    ));
  let content;
  if (module.id === "lead-enquiries") {
    const rows = state.records
      .filter(
        (record) => record.module === "follow-up" && record.owner === "website",
      )
      .map((record) => [
        record.title,
        record.contact,
        record.reference,
        record.status,
        shortDate(record.createdAt),
      ]);
    content = operationsTable(
      "Enquiries",
      ["Name", "Mobile", "Project", "Status", "Received"],
      renderRows(rows),
      esc,
    );
  } else if (module.id === "customer-ledger") {
    content = <BuyerLedger />;
  } else if (module.id === "project-report") {
    const statuses = [
      "Available",
      "Booked",
      "Sold",
      "Hold",
      "Free",
      "Cancelled",
    ];
    const groups = new Map();
    for (const record of plotRecords()) {
      const data = plotData(record);
      const project = data.project || "Unassigned",
        block = data.block || "Unassigned";
      const key = JSON.stringify([project, block]);
      if (!groups.has(key))
        groups.set(key, {
          project,
          block,
          total: 0,
          counts: Object.fromEntries(statuses.map((status) => [status, 0])),
        });
      const group = groups.get(key),
        status = normalizePlotStatus(data.status || record.status);
      group.total++;
      if (Object.hasOwn(group.counts, status)) group.counts[status]++;
    }
    const rows = Array.from(groups.values(), (group) => [
      group.project,
      group.block,
      group.total,
      ...statuses.map((status) => group.counts[status]),
    ]);
    content = operationsTable(
      "Plot inventory",
      ["Project", "Block", "Total", ...statuses],
      renderRows(rows),
      esc,
    );
  } else {
    content = renderOperations(
      module.id,
      state,
      isAdmin(),
      esc,
      todayInputValue(),
    );
  }
  const shortcuts =
    module.id === "lead-enquiries"
      ? [["follow-up", "Open Follow Up"]]
      : module.id === "customer-management" && isAdmin()
        ? [["customer-ledger", "Buyer Ledger"]]
        : [];
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <h1>{asText(module.label)}</h1>
          <p className="hint">{asText(module.description)}</p>
        </div>
        <div className="action-row">
          {staffChild(
            staffList(
              shortcuts.map(([id, label]) => (
                <button
                  className="btn btn-outline"
                  data-action="switch"
                  data-module={staffText(id)}
                >
                  {staffChild(label)}
                </button>
              )),
            ),
          )}
        </div>
      </section>
      {staffChild(content)}
    </StaffLayout>
  );
}

export { OperationsPage };
