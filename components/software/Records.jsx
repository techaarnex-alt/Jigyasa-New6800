import { AccountSummary } from "./AccountSummary.jsx";
import { operations } from "../../features/staff-operations/operations-schema.js";
import { operationReports, importForm } from "./OperationsViews.jsx";
import { OperationsPage } from "./Operations.jsx";
import {
  PartnerSaleReport,
  PartnerManagement,
  PartnerPayouts,
  PartnerTransactions,
} from "./PartnerPortal.jsx";
import { ProjectStatus } from "./ProjectStatus.jsx";
import { Expenses, ReportsPanel } from "./Reports.jsx";
import { Registration } from "./Registration.jsx";
import { PlotManagement } from "./PlotManagement.jsx";
import { HrManagement, AttendanceManagement } from "./HumanResources.jsx";
import { DaybookManagement } from "./Daybook.jsx";
import { InvestorManagement } from "./Investors.jsx";
import { KisanManagement } from "./LandManagement.jsx";
import { AdminPanel } from "./Admin.jsx";
import { state } from "./state.js";
import {
  asText,
  staffList,
  staffAttributes,
  staffChild,
  StaffSelect,
} from "./viewProps.jsx";
import { esc } from "./session.js";
import { recordStatus, shortDate, moduleSummary } from "./Dashboard.jsx";
import { StaffLayout } from "./Layout.jsx";
import { isAdmin } from "./navigation.js";

function Module({ module }) {
  if (
    Object.hasOwn(operations, module.id) ||
    Object.hasOwn(operationReports, module.id)
  )
    return <OperationsPage module={module} />;
  if (module.id === "franchise-sale-report") return <PartnerSaleReport />;
  if (module.id === "franchise-partners")
    return <PartnerManagement module={module} />;
  if (module.id === "franchise-partner-accounts")
    return <PartnerPayouts module={module} />;
  if (module.id === "franchise-partner-transactions")
    return <PartnerTransactions module={module} />;
  if (module.id === "project-status") return <ProjectStatus module={module} />;
  if (module.id === "account-summary") return <AccountSummary />;
  if (module.id === "expenses") return <Expenses />;
  if (module.id === "registration") return <Registration />;
  if (module.id === "plot-management") return <PlotManagement />;
  if (module.id === "hr") return <HrManagement />;
  if (module.id === "attendance") return <AttendanceManagement />;
  if (module.id === "daybook") return <DaybookManagement />;
  if (module.id === "investor") return <InvestorManagement />;
  if (module.id === "kisan") return <KisanManagement />;
  if (module.id === "admin") return <AdminPanel />;
  if (module.id === "report") return <ReportsPanel />;
  const selected = state.records.find(
    (record) => record.id === state.selectedId && record.module === module.id,
  );
  const query = state.search.toLowerCase();
  const records = state.records
    .filter((record) => record.module === module.id)
    .filter(
      (record) =>
        !query ||
        [
          record.title,
          record.contact,
          record.reference,
          record.status,
          record.notes,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query),
    );
  const options = staffList(
    module.statuses.map((status) => (
      <option
        {...staffAttributes(selected?.status === status ? "selected" : "")}
      >
        {asText(status)}
      </option>
    )),
  );
  const reportTools =
    module.id === "report" ? (
      <button className="btn btn-soft" data-action="download">
        Download CSV
      </button>
    ) : (
      ""
    );
  const newRecordButton = (
    <button className="btn btn-outline" data-action="new-record">
      New record
    </button>
  );
  const protectionHint = module.locked
    ? "Cheque-alert notes are saved as protected, non-deletable records."
    : "All saved information stays in this local software database.";
  const statusField = (
    <div className="field">
      <label htmlFor="status">Status</label>
      <StaffSelect id="status" name="status">
        {staffChild(options)}
      </StaffSelect>
    </div>
  );
  const recordFields = (
    <>
      <div className="field">
        <label htmlFor="title">{asText(module.titleLabel)}</label>
        <input
          id="title"
          name="title"
          required
          defaultValue={asText(selected?.title || "")}
          placeholder="Enter a clear record title"
        />
      </div>
      <div className="field">
        <label htmlFor="contact">{asText(module.contactLabel)}</label>
        <input
          id="contact"
          name="contact"
          defaultValue={asText(selected?.contact || "")}
          placeholder="Name, phone number, or team"
        />
      </div>
      <div className="field">
        <label htmlFor="reference">{asText(module.referenceLabel)}</label>
        <input
          id="reference"
          name="reference"
          defaultValue={asText(selected?.reference || "")}
          placeholder="Add a plot, date, receipt, or location"
        />
      </div>
      <div className="field">
        <label htmlFor="amount">{asText(module.amountLabel)}</label>
        <input
          id="amount"
          name="amount"
          defaultValue={asText(selected?.amount || "")}
          placeholder="Add an amount, count, or value"
        />
      </div>
      <div className="field">
        <label htmlFor="notes">Notes</label>
        <textarea
          id="notes"
          name="notes"
          placeholder="Add the next step, decision, or supporting detail"
          defaultValue={asText(selected?.notes || "")}
        />
        <span className="field-help">{asText(protectionHint)}</span>
      </div>
    </>
  );
  const clear = (
    <button className="btn btn-outline" type="button" data-action="new-record">
      Clear form
    </button>
  );
  const form = (
    <aside className="form-panel">
      <div className="form-head">
        <div>
          <h2>{selected ? "Edit record" : "New record"}</h2>
          <p>
            {selected
              ? "Update the details, then save your changes."
              : "Complete the fields below and save the new entry."}
          </p>
        </div>
      </div>
      <div className="form-quick-actions">
        {clear}
        <button
          className="btn btn-danger"
          type="button"
          data-action="delete-form"
          disabled={!selected || selected.locked || module.locked}
        >
          Delete record
        </button>
      </div>
      <form id="recordForm" className="form-body">
        <input type="hidden" name="id" defaultValue={selected?.id || ""} />
        <input type="hidden" name="module" defaultValue={module.id} />
        {recordFields}
        {statusField}
        <div className="form-actions">
          <button className="btn btn-gold" type="submit">
            Save record
          </button>
        </div>
      </form>
    </aside>
  );
  const recordsList = records.length ? (
    staffList(
      records.map((record) => {
        const recordActions = (
          <>
            {staffChild(recordStatus(record))}
            <button
              className="btn btn-soft btn-small"
              data-action="edit"
              data-id={asText(record.id)}
            >
              Edit
            </button>
            <button
              className="btn btn-outline btn-small"
              data-action="keep"
              data-id={asText(record.id)}
            >
              {staffChild(record.kept ? "Unkeep" : "Keep")}
            </button>
          </>
        );
        return (
          <article className="record-row">
            <div>
              <div className="record-title">
                {asText(record.title)}
                {staffChild(
                  record.locked ? (
                    <span className="lock-note">NON-DELETABLE</span>
                  ) : (
                    ""
                  ),
                )}
              </div>
              <div className="record-info">
                {asText(record.contact || "No contact")}
                {" · "}
                {asText(record.reference || "No reference")}
              </div>
              <div className="record-info">
                {asText(record.amount || "No value")}
                {" · updated "}
                {staffChild(shortDate(record.updatedAt))}
                {" · "}
                <span className="record-id">{asText(record.id)}</span>
              </div>
            </div>
            <div className="record-actions">{staffChild(recordActions)}</div>
          </article>
        );
      }),
    )
  ) : (
    <div className="empty">
      {"No matching "}
      {asText(module.label.toLowerCase())}
      {" records yet. Add the first one using the form."}
    </div>
  );
  const passwordPanel =
    module.id === "admin" ? (
      <section className="panel mt-[20px]! max-w-[600px]!">
        <div className="panel-head">
          <div>
            <h2>Change your login password</h2>
            <div className="hint">
              Replace the starter password before regular staff use.
            </div>
          </div>
        </div>
        <form id="passwordForm" className="panel-body">
          <div className="field">
            <label htmlFor="currentPassword">Current password</label>
            <input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="newPassword">New password</label>
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength="10"
              required
            />
            <span className="field-help">Use at least 10 characters.</span>
          </div>
          <button className="btn btn-gold" type="submit">
            Save new password
          </button>
        </form>
      </section>
    ) : (
      ""
    );
  const summary = moduleSummary(module);
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">{asText(module.eyebrow)}</div>
          <h1>
            {asText(module.label)}
            {staffChild(module.adminOnly ? " · Admin only" : "")}
          </h1>
          <p className="hint">{asText(module.description)}</p>
        </div>
        <div className="action-row">
          {staffChild(reportTools)}
          {staffChild(newRecordButton)}
        </div>
      </section>
      <section className="workspace">
        {staffChild(form)}
        <article className="panel">
          <div className="records-top">
            <div>
              <h2>Saved records</h2>
              <div className="hint">
                {staffChild(records.length)}
                {" record"}
                {staffChild(records.length === 1 ? "" : "s")}
                {" shown"}
              </div>
            </div>
            <input
              className="search"
              data-search="true"
              defaultValue={asText(state.search)}
              placeholder="Search this module"
              aria-label="Search saved records"
            />
          </div>
          <div className="record-list">{staffChild(recordsList)}</div>
        </article>
      </section>
      {staffChild(summary)}
      {staffChild(
        module.id === "visitor-management" && isAdmin()
          ? importForm(module.id, esc)
          : "",
      )}
      {staffChild(passwordPanel)}
    </StaffLayout>
  );
}

export { Module };
