import { PagedTable } from "./Paged.jsx";
import { NumberCard } from "./NumberCard.jsx";
import { cellValue } from "./cellValue.jsx";
import {
  asText,
  staffAttributes,
  staffChild,
  staffList,
  staffText,
  StaffSelect,
} from "./viewProps.jsx";
import {
  isOperationLink,
  operations,
  operationsPrefix,
} from "../../features/staff-operations/operations-schema.js";
import { buyerDetails } from "./Dashboard.jsx";

export const operationReports = {
  "lead-enquiries": {
    label: "Website Enquiries",
    description: "Review call-back requests received from the public website.",
  },
  "customer-ledger": {
    label: "Buyer Ledger",
    description:
      "Review registration payments across all plots or choose one booking.",
  },
  "booking-cancellation": {
    label: "Cancellation",
    description:
      "Cancel a booking, then pay or collect the money in monthly EMIs.",
  },
};

const rupee = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

export const formatOperationsMoney = (value) => rupee.format(Number(value));

export function operationValues(record) {
  let details = {};
  if (record?.notes?.startsWith(operationsPrefix)) {
    try {
      details = JSON.parse(record.notes.slice(operationsPrefix.length)) || {};
    } catch {}
  }
  return {
    title: record?.title || "",
    contact: record?.contact || "",
    reference: record?.reference || "",
    amount: record?.amount || "",
    description: record?.notes || "",
    status: record?.status || "",
    ...details,
  };
}

export function operationsTable(heading, columns, rows, esc) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{asText(heading)}</h2>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                {staffChild(
                  staffList(
                    columns.map((column) => (
                      <th scope="col">{asText(column)}</th>
                    )),
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {staffChild(
                staffList(rows) || (
                  <tr>
                    <td colSpan={staffText(columns.length)} className="empty">
                      No records found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </PagedTable>
        </div>
      </div>
    </section>
  );
}

export function importForm(module, esc) {
  const lead = module === "crm";
  const columns = lead
    ? "name, phone, email, project, source, follow_up, notes"
    : "name, phone, project, visit_date, purpose, notes";
  return (
    <form id="operationsImportForm" className="panel module-insight">
      <input type="hidden" name="module" defaultValue={asText(module)} />
      <div className="panel-head">
        <div>
          <h2>
            {"Import "}
            {staffChild(lead ? "Leads" : "Visitors")}
          </h2>
          <p className="hint">
            Choose an Excel workbook (.xlsx) or a CSV file. Put the header and
            up to 200 records on the first sheet. Only name is required. Use
            YYYY-MM-DD or an Excel date cell for dates.
          </p>
        </div>
      </div>
      <div className="panel-body">
        <p>
          <code>{staffChild(columns)}</code>
        </p>
        <label className="field">
          Spreadsheet
          <input
            name="file"
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
          />
        </label>
        <div className="action-row">
          <button className="btn btn-gold" type="submit">
            Import records
          </button>
        </div>
        <p className="hint" data-form-result="" role="status" />
      </div>
    </form>
  );
}

function Field({ field, value, records, esc }) {
  const attrs = `name="${field.name}" ${field.required ? "required" : ""} ${field.max ? `maxlength="${field.max}"` : ""}`;
  let control;
  if (field.link) {
    const options = records.filter((record) =>
      isOperationLink(record, field.link),
    );
    const missing = value && !options.some((record) => record.id === value);
    control = (
      <StaffSelect {...staffAttributes(attrs)}>
        <option value="">
          {"Select "}
          {asText(field.label.toLowerCase())}
        </option>{" "}
        {staffChild(
          missing ? (
            <option value={asText(value)} data-staff-selected="">
              Previously selected record
            </option>
          ) : (
            ""
          ),
        )}{" "}
        {staffChild(
          staffList(
            options.map((record) => (
              <option
                value={asText(record.id)}
                {...staffAttributes(value === record.id ? "selected" : "")}
              >
                {asText(record.title)}
                {" ("}
                {asText(record.id)})
              </option>
            )),
          ),
        )}
      </StaffSelect>
    );
  } else if (field.type === "textarea") {
    control = (
      <textarea {...staffAttributes(attrs)} defaultValue={asText(value)} />
    );
  } else {
    control = (
      <input
        {...staffAttributes(attrs)}
        type={staffText(field.type || "text")}
        defaultValue={asText(value)}
        {...staffAttributes(
          field.type === "number"
            ? 'min="0.01" max="9999999999.99" step="0.01"'
            : "",
        )}
      />
    );
  }
  return (
    <label
      className={
        "plot-field" + staffText(field.type === "textarea" ? " full" : "")
      }
    >
      <span>{asText(field.label)}</span>
      {staffChild(control)}
    </label>
  );
}

export function renderOperations(module, state, isAdmin, esc, today) {
  const definition = operations[module];
  const buyers = module === "customer-management";
  const records = state.records.filter(
    (record) =>
      record.module === module || (buyers && record.module === "buyers"),
  );
  const selected = records.find(
    (record) => record.module === module && record.id === state.selectedId,
  );
  const values = operationValues(selected);
  // Vehicles are no longer kept, so drivers show one only if it was saved earlier.
  const fields = definition.fields.filter(
    (item) =>
      item.link !== "vehicle-management" ||
      records.some((record) => operationValues(record)[item.name]),
  );
  const attendance = module === "attendance-request";
  const canEdit = (record) =>
    record.module === module &&
    (!attendance || isAdmin || record.status === "Pending");
  const controls =
    !attendance || (isAdmin && selected) ? (
      <label className="plot-field">
        <span>Status</span>
        <StaffSelect name="status">
          {" "}
          {staffChild(
            staffList(
              definition.statuses.map((status) => (
                <option
                  {...staffAttributes(
                    values.status === status ? "selected" : "",
                  )}
                >
                  {asText(status)}
                </option>
              )),
            ),
          )}
        </StaffSelect>
      </label>
    ) : (
      ""
    );
  const canShowForm = !attendance || !isAdmin || selected;
  const inputs =
    attendance && isAdmin
      ? ""
      : staffList(
          fields.map((item) => (
            <Field
              field={item}
              value={
                values[item.name] ||
                (!selected && item.name === "date" ? today : "")
              }
              records={state.records}
              esc={esc}
            />
          )),
        );
  const form = canShowForm ? (
    <form id="operationsRecordForm" className="plot-form">
      <input type="hidden" name="module" defaultValue={asText(module)} />
      <input
        type="hidden"
        name="id"
        defaultValue={asText(selected?.id || "")}
      />
      <div className="plot-form-head">
        <h2>
          {staffChild(
            attendance && isAdmin
              ? "Review request"
              : selected
                ? "Edit record"
                : buyers
                  ? "Add buyer"
                  : "Add record",
          )}
        </h2>
      </div>
      <div className="plot-form-body">
        <div className="plot-fields">
          {staffChild(inputs)}
          {staffChild(controls)}
        </div>
        <p className="hint" data-form-result="" role="status" />
      </div>
      <div className="plot-form-actions">
        <button
          className="btn btn-outline"
          type="button"
          data-action="operations-clear"
        >
          Clear
        </button>
        <button className="btn btn-gold" type="submit">
          {"Save "}
          {staffChild(attendance ? "request" : buyers ? "buyer" : "record")}
        </button>
      </div>
    </form>
  ) : (
    ""
  );
  const columns = fields.filter(
    (item) => item.type !== "textarea" || attendance,
  );
  const display = (item, value) => {
    if (!value) return "—";
    if (item.link)
      return (
        state.records.find(
          (record) => record.module === item.link && record.id === value,
        )?.title || value
      );
    if (item.type === "number") return formatOperationsMoney(value);
    return value;
  };
  const rows = records.map((record) => {
    const data = operationValues(record);
    const legacy = record.module === "buyers" ? buyerDetails(record) : null;
    if (legacy) data.email = legacy.email;
    return (
      <tr>
        {staffChild(attendance ? <td>{asText(record.title)}</td> : "")}
        {staffChild(
          staffList(
            columns.map((item) => (
              <td>{cellValue(asText(display(item, data[item.name])))}</td>
            )),
          ),
        )}
        <td>{asText(record.status)}</td>
        <td>
          {staffChild(
            canEdit(record) ? (
              <button
                className="btn btn-soft btn-small"
                data-action="operations-edit"
                data-id={asText(record.id)}
              >
                {staffChild(attendance && isAdmin ? "Review" : "Edit")}
              </button>
            ) : legacy ? (
              <details>
                <summary>Saved details</summary>
                {legacy.source && <div>Enquiry source: {legacy.source}</div>}
                {record.amount && <div>Expected budget: {record.amount}</div>}
                {legacy.requirements && <div>{legacy.requirements}</div>}
              </details>
            ) : (
              ""
            ),
          )}
        </td>
      </tr>
    );
  });
  const summary =
    module === "crm" ? (
      <section className="insight-grid module-insight">
        {" "}
        {staffChild(
          staffList(
            [
              ["Total leads", records],
              [
                "Open leads",
                records.filter(
                  (record) => !["Converted", "Closed"].includes(record.status),
                ),
              ],
              [
                "Follow-ups due",
                records.filter((record) => {
                  const due = operationValues(record).followUp;
                  return (
                    due &&
                    due <= today &&
                    !["Converted", "Closed"].includes(record.status)
                  );
                }),
              ],
            ].map(([label, items]) => (
              <NumberCard variant="insight" label={label} value={items.length} items={items} />
            )),
          ),
        )}{" "}
      </section>
    ) : (
      ""
    );
  return staffList([
    summary,
    form ? (
      <section className="module-insight">{staffChild(form)}</section>
    ) : (
      ""
    ),
    definition.importable ? importForm(module, esc) : "",
    operationsTable(
      "Saved records",
      [
        ...(attendance ? ["Employee"] : []),
        ...columns.map((item) => item.label),
        "Status",
        "Action",
      ],
      rows,
      esc,
    ),
  ]);
}

export function parseOperationsCsv(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false,
    closed = false;
  text = text.replace(/^\uFEFF/, "");
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
    closed = false;
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else cell += char;
    } else if (char === ",") endCell();
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      endRow();
    } else if (char === '"' && !cell && !closed) quoted = true;
    else if (closed || char === '"')
      throw new Error("A CSV cell contains invalid quoting.");
    else cell += char;
  }
  if (quoted) throw new Error("A quoted CSV cell is incomplete.");
  endRow();
  const [head, ...data] = rows;
  const headers = head?.map((value) =>
    value.toLowerCase().replace(/\s+/g, "_"),
  );
  if (
    !headers?.includes("name") ||
    new Set(headers).size !== headers.length ||
    !data.length
  ) {
    throw new Error("Include a unique name column and at least one data row.");
  }
  if (data.some((values) => values.length !== headers.length))
    throw new Error(
      "Each CSV row must have the same number of columns as the header.",
    );
  return data.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index]])),
  );
}
