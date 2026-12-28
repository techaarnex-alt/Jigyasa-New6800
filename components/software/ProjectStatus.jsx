import { PagedTable } from "./Paged.jsx";
import { useState } from "react";
import { StaffLayout } from "./Layout.jsx";
import { asText, staffChild, staffText, staffList } from "./viewProps.jsx";
import { esc, roleLabel } from "./session.js";
import { state } from "./state.js";
import { canEditModule, isAdmin } from "./navigation.js";
import { specialField, specialSelect } from "./Daybook.jsx";
import { recordStatus, shortDate } from "./Dashboard.jsx";
import { operationsTable } from "./OperationsViews.jsx";
import { normalizePlotStatus, PlotBatchFields, plotData, plotRecords } from "./Plots.jsx";
import { FiEdit2 } from "react-icons/fi";

function PasswordPage() {
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">SECURE ACCOUNT</div>
          <h1>Change password</h1>
          <p className="hint">
            {"Update the password for your own "}
            {asText(roleLabel(state.user?.role))}
            {" login ID. Other account passwords remain unavailable."}
          </p>
        </div>
      </section>
      <section className="panel max-w-[600px]!">
        <div className="panel-head">
          <div>
            <h2>New password</h2>
            <div className="hint">
              Use at least 10 characters and keep it private.
              {state.user?.role === "Sales Agent" &&
                " Your administrator can view this password, so do not reuse one from another account."}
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
          </div>
          <button className="btn btn-gold" type="submit">
            Save new password
          </button>
        </form>
      </section>
    </StaffLayout>
  );
}

function ProjectReport({ query }) {
  const statuses = ["Available", "Booked", "Sold", "Hold", "Free", "Cancelled"];
  const groups = new Map();

  for (const record of plotRecords()) {
    const data = plotData(record);
    const project = data.project || "Unassigned";
    if (!asText(project).toLowerCase().includes(query)) continue;

    const block = data.block || "Unassigned";
    const key = JSON.stringify([project, block]);
    if (!groups.has(key)) {
      groups.set(key, {
        project,
        block,
        total: 0,
        counts: Object.fromEntries(statuses.map((status) => [status, 0])),
      });
    }

    const group = groups.get(key);
    const status = normalizePlotStatus(data.status || record.status);
    group.total++;
    group.counts[status]++;
  }

  const rows = Array.from(groups, ([key, group]) => (
    <tr key={key}>
      <td>{asText(group.project)}</td>
      <td>{asText(group.block)}</td>
      <td>{group.total}</td>
      {statuses.map((status) => (
        <td key={status} className={group.counts[status] ? "plot-count-" + status.toLowerCase() : undefined}>{group.counts[status]}</td>
      ))}
    </tr>
  ));

  return operationsTable(
    "Project Report",
    ["Project", "Block", "Total", ...statuses],
    rows,
  );
}

function ProjectStatus({ module }) {
  const [blockName, setBlockName] = useState("");
  const projectRecords = state.records.filter(
    (record) => record.module === module.id,
  );
  const query = state.search.toLowerCase();
  const editable = canEditModule(module);
  const selected = projectRecords.find(
    (record) => record.id === state.selectedId,
  );
  // A saved project without a block can still get one, together with its plots.
  const canCreateBlock = isAdmin() && !selected?.reference;
  const projects = projectRecords.filter((record) =>
    record.title.toLowerCase().includes(query),
  );
  const form =
    editable && state.projectStatusFormOpen ? (
      <form id="recordForm" className="plot-form module-insight">
        <input type="hidden" name="module" defaultValue="project-status" />
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="plot-form-head">
          <h2>{staffChild(selected ? "Edit project" : "Add project")}</h2>
        </div>
        <div className="plot-form-body plot-fields">
          <label className="plot-field">
            <span>Project name</span>
            <input
              name="title"
              required
              maxLength="140"
              defaultValue={asText(selected?.title || "")}
            />
          </label>
          <label className="plot-field">
            <span>Charges</span>
            <input
              name="charges"
              type="number"
              min="0"
              max="9999999999.99"
              step="0.01"
              defaultValue={asText(selected?.charges ?? "")}
            />
          </label>{" "}
          {staffChild(specialField("Location", "contact", selected?.contact))}{" "}
          <label className="plot-field">
            <span>{canCreateBlock ? "Block name" : "Block / plot"}</span>
            <input
              name="reference"
              defaultValue={asText(selected?.reference)}
              onChange={(event) => setBlockName(event.target.value)}
              maxLength={canCreateBlock ? 140 : 160}
            />
          </label>
          {canCreateBlock && blockName.trim() && <PlotBatchFields />}
          {staffChild(specialField("Plot rate (summary)", "amount", selected?.amount))}{" "}
          {staffChild(
            specialSelect(
              "Status",
              "status",
              [
                ...new Set([
                  ...module.statuses,
                  ...(selected?.status ? [selected.status] : []),
                ]),
              ],
              selected?.status,
            ),
          )}{" "}
          {staffChild(
            specialField("Notes", "notes", selected?.notes, {
              type: "textarea",
              full: true,
            }),
          )}{" "}
        </div>
        <div className="plot-form-actions">
          {" "}
          {staffChild(
            selected && !selected.locked ? (
              <button
                type="button"
                className="btn btn-danger"
                data-action="delete-form"
              >
                Delete project
              </button>
            ) : (
              ""
            ),
          )}{" "}
          <button
            type="button"
            className="btn btn-outline"
            data-action="project-status-cancel"
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-gold">
            Save project
          </button>
        </div>
      </form>
    ) : (
      ""
    );
  const rows = staffList(
    projects.map((record, index) => (
      <tr>
        <td className="muted">{staffChild(index + 1)}</td>
        <td>
          <details className="project-status-details">
            <summary>{asText(record.title)}</summary>
            <dl>
              <dt>Location</dt>
              <dd>{asText(record.contact || "—")}</dd>
              <dt>{"Block / plot"}</dt>
              <dd>{asText(record.reference || "—")}</dd>
              <dt>Plot rate</dt>
              <dd>{asText(record.amount || "—")}</dd>
              <dt>Status</dt>
              <dd>{staffChild(recordStatus(record))}</dd>
              <dt>Updated</dt>
              <dd>{staffChild(shortDate(record.updatedAt))}</dd>{" "}
              {staffChild(
                record.notes ? (
                  <>
                    <dt>Notes</dt>
                    <dd>{asText(record.notes)}</dd>
                  </>
                ) : (
                  ""
                ),
              )}
            </dl>
          </details>
        </td>
        <td>
          {staffChild(
            record.charges == null || record.charges === ""
              ? "—"
              : esc(record.charges),
          )}
        </td>
        {staffChild(
          editable ? (
            <td>
              <button
                type="button"
                className="btn btn-soft btn-small project-status-edit"
                data-action="project-status-edit"
                data-id={asText(record.id)}
                aria-label={"Edit " + asText(record.title)}
                title="Edit project"
              >
                <FiEdit2 className="nav-ico" aria-hidden="true" />
              </button>
            </td>
          ) : (
            ""
          ),
        )}
      </tr>
    )),
  );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <h1>Project Status</h1>
          <p className="hint">View projects</p>
        </div>
      </section>
      <form id="projectStatusSearch" className="panel module-insight">
        <div className="panel-body">
          <label className="plot-field">
            <span>Enter Project Name</span>
            <input
              name="query"
              type="search"
              defaultValue={asText(state.search)}
              placeholder="Enter project name"
            />
          </label>
        </div>
        <div className="plot-form-actions project-status-actions">
          <button className="btn btn-soft" type="submit">
            Search
          </button>
          <button
            className="btn btn-outline"
            type="button"
            data-action="project-status-reset"
          >
            Reset
          </button>{" "}
          {staffChild(
            editable ? (
              <button
                className="btn btn-gold"
                type="button"
                data-action="project-status-add"
              >
                Add New
              </button>
            ) : (
              ""
            ),
          )}{" "}
        </div>
      </form>
      {staffChild(form)}
      <section className="plot-table-wrap project-status-table">
        <PagedTable className="plot-table">
          <thead>
            <tr>
              <th scope="col">S. No.</th>
              <th scope="col">Project</th>
              <th scope="col">Charges</th>
              {staffChild(editable ? <th scope="col">Edit</th> : "")}
            </tr>
          </thead>
          <tbody>
            {staffChild(
              rows || (
                <tr>
                  <td colSpan={staffText(editable ? 4 : 3)} className="empty">
                    {staffChild(
                      query
                        ? "No projects match your search."
                        : "No projects have been saved yet.",
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </PagedTable>
      </section>
      {isAdmin() && <ProjectReport query={query} />}
    </StaffLayout>
  );
}

export { ProjectStatus, PasswordPage };
