import { PagedTable } from "./Paged.jsx";
import { showDate } from "./cellValue.jsx";
import { printMoneyHtml } from "./printMoney.js";
import {
  isIndividualPartner,
  visibleModules,
  isAccount,
} from "./navigation.js";
import { state, modules } from "./state.js";
import {
  asText,
  staffChild,
  staffList,
  staffText,
  staffAttributes,
  StaffSelect,
} from "./viewProps.jsx";
import {
  insightCard,
  recordStatus,
  shortDate,
  formatMoney,
  totalAmount,
  moneyValue,
} from "./Dashboard.jsx";
import { StaffLayout } from "./Layout.jsx";
import { esc, showNotice } from "./session.js";
import { todayInputValue } from "./Registration.jsx";
import { recordStyles } from "./printStyles.js";

function PartnerDashboard() {
  const partner = isIndividualPartner();
  const buyers = state.records.filter(
    (record) => record.module === "franchise-buyers",
  );
  const bookings = partner
    ? []
    : state.records.filter((record) => record.module === "franchise-booking");
  const pending = state.records.filter(
    (record) =>
      record.module === "franchise-pendency" &&
      !/resolved/i.test(record.status),
  );
  const dues = state.records.filter(
    (record) =>
      record.module === "franchise-dues" && !/paid/i.test(record.status),
  );
  const holds = partner
    ? []
    : state.records.filter(
        (record) =>
          record.module === "franchise-plot-hold" &&
          /hold/i.test(record.status),
      );
  const projectStatus = state.records.filter(
    (record) => record.module === "project-status",
  );
  const recent = [...state.records]
    .filter((record) => record.module !== "project-status")
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 6);
  const moduleTotals = visibleModules()
    .filter((module) => module.id !== "franchise-sale-report")
    .map((module) => ({
      ...module,
      count: state.records.filter((record) => record.module === module.id)
        .length,
    }));
  const accountLabel = partner ? "Partner" : "Franchise";
  const description = partner
    ? "This workspace keeps your buyer, project-status, pendency, dues, and sale-report records separate from the administrator dashboard."
    : "This workspace keeps your buyer, booking, payment follow-up, and plot-hold records separate from the administrator dashboard.";
  const action = partner ? (
    <button
      className="btn btn-gold"
      data-action="switch"
      data-module="franchise-pendency"
    >
      Open Pendency
    </button>
  ) : (
    <button
      className="btn btn-gold"
      data-action="switch"
      data-module="franchise-booking"
    >
      Add Booking
    </button>
  );
  const metrics = partner ? (
    <>
      {staffChild(
        insightCard("My buyers", buyers, "Saved by this account"),
      )}
      {staffChild(
        insightCard(
          "Pending actions",
          [...pending, ...dues],
          "Pendency and dues",
        ),
      )}
      {staffChild(insightCard("Open dues", dues, "EMI and custom dues"))}
      {staffChild(
        insightCard(
          "Project status",
          projectStatus,
          "Read-only site records",
        ),
      )}
    </>
  ) : (
    <>
      {staffChild(
        insightCard("My buyers", buyers, "Saved by this account"),
      )}
      {staffChild(
        insightCard("My bookings", bookings, "Draft and confirmed"),
      )}
      {staffChild(
        insightCard(
          "Pending actions",
          [...pending, ...dues],
          "Pendency and dues",
        ),
      )}
      {staffChild(
        insightCard("Plots on hold", holds, "Active hold records"),
      )}
    </>
  );
  return (
    <StaffLayout>
      <section className="dashboard-view">
        <section className="page-head">
          <div>
            <div className="eyebrow">
              {staffChild(accountLabel.toUpperCase())}
              {" SALES PORTAL"}
            </div>
            <h1>
              {"Welcome, "}
              {asText((state.user?.name || accountLabel).split(" ")[0])}.
            </h1>
            <p className="hint">{staffChild(description)}</p>
          </div>
          <div className="action-row">
            <button
              className="btn btn-outline"
              data-action="switch"
              data-module="franchise-buyers"
            >
              Add Buyer
            </button>
            {staffChild(action)}
          </div>
        </section>
        <section className="dashboard-grid">{staffChild(metrics)}</section>
        <section className="split dashboard-panels">
          <article className="panel">
            <div className="panel-head">
              <div>
                <h2>My recent activity</h2>
                <div className="hint">
                  {"Only records saved with this "}
                  {staffChild(accountLabel.toLowerCase())}
                  {" account are shown."}
                </div>
              </div>
              <button
                className="btn btn-soft btn-small"
                data-action="switch"
                data-module="franchise-sale-report"
              >
                Open sale report
              </button>
            </div>
            <div className="panel-body">
              <div className="activity">
                {staffChild(
                  staffList(
                    recent.map((record) => (
                      <div className="activity-row">
                        <span className="dot" />
                        <div>
                          <div className="activity-title">
                            {asText(record.title)}
                          </div>
                          <div className="activity-meta">
                            {asText(
                              modules.find(
                                (module) => module.id === record.module,
                              )?.label || record.module,
                            )}
                            {" · "}
                            {asText(
                              record.contact ||
                                record.reference ||
                                "No contact added",
                            )}
                          </div>
                        </div>
                        <div>
                          {staffChild(recordStatus(record))}
                          <div className="record-id">
                            {staffChild(shortDate(record.updatedAt))}
                          </div>
                        </div>
                      </div>
                    )),
                  ) || (
                    <div className="empty">
                      No records have been saved with this account yet.
                    </div>
                  ),
                )}
              </div>
            </div>
          </article>
          <article className="panel">
            <div className="panel-head">
              <div>
                <h2>
                  {staffChild(accountLabel)}
                  {" workspace"}
                </h2>
                <div className="hint">Open any available workspace.</div>
              </div>
            </div>
            <div className="panel-body">
              <div className="dashboard-section-grid">
                {staffChild(
                  staffList(
                    moduleTotals.map((module) => (
                      <button
                        className="dashboard-section"
                        data-action="switch"
                        data-module={staffText(module.id)}
                      >
                        <span>{asText(module.label)}</span>
                        <b>{staffChild(module.count)}</b>
                      </button>
                    )),
                  ),
                )}
              </div>
            </div>
          </article>
        </section>
      </section>
    </StaffLayout>
  );
}

function PartnerSaleReport() {
  const partner = isIndividualPartner();
  const buyers = state.records.filter(
    (record) => record.module === "franchise-buyers",
  );
  const bookings = partner
    ? []
    : state.records.filter((record) => record.module === "franchise-booking");
  const confirmed = bookings.filter((record) =>
    /booked|confirmed/i.test(record.status),
  );
  const pending = state.records.filter(
    (record) =>
      record.module === "franchise-pendency" &&
      !/resolved/i.test(record.status),
  );
  const dues = state.records.filter(
    (record) =>
      record.module === "franchise-dues" && !/paid/i.test(record.status),
  );
  const holds = partner
    ? []
    : state.records.filter(
        (record) =>
          record.module === "franchise-plot-hold" &&
          /hold/i.test(record.status),
      );
  const activity = partner ? [...buyers, ...pending, ...dues] : bookings;
  const rows = staffList(
    activity
      .slice()
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map((record, index) => (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(record.title)}</strong>
          </td>
          <td>
            {staffChild(
              partner
                ? esc(
                    modules.find((module) => module.id === record.module)
                      ?.label || record.module,
                  )
                : esc(record.reference || "—"),
            )}
          </td>
          <td>{asText(record.amount || "—")}</td>
          <td>{staffChild(recordStatus(record))}</td>
          <td>{staffChild(shortDate(record.updatedAt))}</td>
        </tr>
      )),
  );
  const insights = partner ? (
    <>
      {staffChild(
        insightCard("Buyer files", buyers, "Saved through this account"),
      )}
      {staffChild(
        insightCard("Open pendency", pending, "Items to follow up"),
      )}
      {staffChild(
        insightCard("Open dues", dues, formatMoney(totalAmount(dues))),
      )}
      {staffChild(
        insightCard(
          "Workspace records",
          activity,
          "Buyer, pendency, and dues",
        ),
      )}
    </>
  ) : (
    <>
      {staffChild(
        insightCard("Buyer files", buyers, "Saved through this account"),
      )}
      {staffChild(
        insightCard(
          "Confirmed bookings",
          confirmed,
          formatMoney(totalAmount(confirmed)),
        ),
      )}
      {staffChild(
        insightCard("Open dues", dues, formatMoney(totalAmount(dues))),
      )}
      {staffChild(
        insightCard("Plots on hold", holds, "Awaiting confirmation"),
      )}
    </>
  );
  const heading = partner ? "My workspace activity" : "My booking activity";
  const subtitle = partner
    ? "Only your buyer, pendency, and dues records are included."
    : "Only your own booking records are included.";
  const typeHeading = partner ? "Record type" : "Project / plot";
  const empty = partner
    ? "No buyer, pendency, or dues records saved yet."
    : "No booking records saved yet.";
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">
            {staffChild(esc(state.user?.role || "Franchise").toUpperCase())}
            {" SALES REPORT"}
          </div>
          <h1>My sale report</h1>
          <p className="hint">
            This is a read-only live summary of records saved through your own
            login ID.
          </p>
        </div>
      </section>
      <section className="insight-grid">{staffChild(insights)}</section>
      <section className="panel mt-[20px]!">
        <div className="panel-head">
          <div>
            <h2>{staffChild(heading)}</h2>
            <div className="hint">{staffChild(subtitle)}</div>
          </div>
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <PagedTable className="plot-table">
              <thead>
                <tr>
                  <th>S. No.</th>
                  <th>{staffChild(partner ? "Record" : "Buyer / booking")}</th>
                  <th>{staffChild(typeHeading)}</th>
                  <th>Value</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  rows || (
                    <tr>
                      <td colSpan="6" className="empty">
                        {staffChild(empty)}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </PagedTable>
          </div>
        </div>
      </section>
    </StaffLayout>
  );
}

const partnerPayoutPrefix = "PARTNER_PAYOUT::";

const partnerTransactionPrefix = "PARTNER_TRANSACTION::";

const partnerProfilePrefix = "PARTNER_PROFILE::";

const brokerageTdsPercent = 5;

function partnerFinanceData(record, prefix) {
  try {
    return String(record?.notes || "").startsWith(prefix)
      ? JSON.parse(String(record.notes).slice(prefix.length))
      : {};
  } catch {
    return {};
  }
}

function brokerageTdsAmount(record) {
  const data = partnerFinanceData(record, partnerTransactionPrefix);
  return (moneyValue(data.grossAmount) * brokerageTdsPercent) / 100;
}

function brokerageNetAmount(record) {
  const data = partnerFinanceData(record, partnerTransactionPrefix),
    gross = moneyValue(data.grossAmount);
  return gross ? gross - brokerageTdsAmount(record) : moneyValue(record.amount);
}

function PartnerManagement({ module }) {
  const moduleId = module?.id || "partner-management";
  const records = state.records
    .filter((record) => record && record.module === moduleId)
    .sort((a, b) => a.title.localeCompare(b.title));
  const partners = records.filter(
    (record) =>
      partnerFinanceData(record, partnerProfilePrefix).type !== "Co-Partner",
  );
  const selected = records.find((record) => record.id === state.selectedId);
  const data = partnerFinanceData(selected, partnerProfilePrefix);
  const parentOptions = staffList(
    partners
      .filter((record) => record.id !== selected?.id)
      .map((record) => (
        <option
          value={asText(record.title)}
          {...staffAttributes(
            data.parentPartner === record.title ? "selected" : "",
          )}
        >
          {asText(record.title)}
        </option>
      )),
  );
  const rows = staffList(
    records.map((record) => {
      const item = partnerFinanceData(record, partnerProfilePrefix);
      const isCo = item.type === "Co-Partner";
      return (
        <tr>
          <td>
            <strong>{asText(record.title)}</strong>
            <div className="record-info">{asText(record.contact || "—")}</div>
          </td>
          <td>{staffChild(isCo ? "Co-Partner" : "Partner")}</td>
          <td>{asText(isCo ? item.parentPartner || "Not linked" : "Admin")}</td>
          <td>
            <strong>{asText(record.amount || "0")}%</strong>
          </td>
          <td>{staffChild(isCo ? "Parent Partner" : "Admin")}</td>
          <td>{staffChild(recordStatus(record))}</td>
          <td>
            <button
              className="btn btn-soft btn-small"
              data-action="edit"
              data-id={asText(record.id)}
            >
              Edit
            </button>
          </td>
        </tr>
      );
    }),
  );
  const accessFields = selected ? (
    <div className="field">
      <label>Partner login ID</label>
      <input
        defaultValue={asText(
          data.loginId || "Created before login IDs were required",
        )}
        readOnly
      />
      <span className="field-help">
        The partner can change their own password after signing in.
      </span>
    </div>
  ) : (
    <>
      <div className="field">
        <label>Partner login ID</label>
        <input name="loginId" required placeholder="e.g. priya.partner" />
        <span className="field-help">
          Each new Partner and Co-Partner receives a unique login.
        </span>
      </div>
      <div className="field">
        <label>Temporary password</label>
        <input
          name="initialPassword"
          type="password"
          required
          placeholder="8+ characters: upper, lower, number"
        />
      </div>
    </>
  );
  const form = (
    <aside className="form-panel">
      <div className="form-head">
        <h2>
          {staffChild(selected ? "Edit partner profile" : "Register partner")}
        </h2>
        <p>
          Admin fixes an Partner rate. A Co-Partner is linked under a parent
          Partner, who determines that rate.
        </p>
      </div>
      <form id="partnerProfileForm" className="form-body">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="field">
          <label>Partner type</label>
          <StaffSelect name="type" required>
            <option
              {...staffAttributes(data.type !== "Co-Partner" ? "selected" : "")}
            >
              Partner
            </option>
            <option
              {...staffAttributes(data.type === "Co-Partner" ? "selected" : "")}
            >
              Co-Partner
            </option>
          </StaffSelect>
        </div>
        <div className="field">
          <label>{"Partner / Co-Partner name"}</label>
          <input
            name="name"
            required
            defaultValue={asText(selected?.title || "")}
            placeholder="Full name"
          />
        </div>
        <div className="field">
          <label>{"Phone / email"}</label>
          <input
            name="contact"
            defaultValue={asText(selected?.contact || "")}
          />
        </div>
        <div className="field">
          <label>Parent Partner</label>
          <StaffSelect name="parentPartner">
            <option value="">Admin-managed Partner</option>
            {staffChild(parentOptions)}
          </StaffSelect>
          <span className="field-help">
            Required for a Co-Partner; this identifies the Partner who sets
            their percentage.
          </span>
        </div>
        <div className="field">
          <label>{"Project / area / ID"}</label>
          <input
            name="reference"
            defaultValue={asText(selected?.reference || "")}
          />
        </div>
        <div className="field">
          <label>Fixed normal commission %</label>
          <input
            name="percentage"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={asText(
              String(selected?.amount || "").replace(/[^0-9.]/g, ""),
            )}
          />
          <span className="field-help">
            Partner rate: set by Admin. Co-Partner rate: enter the rate approved
            by the selected parent Partner.
          </span>
        </div>
        <div className="field">
          <label>Rate approval note</label>
          <textarea
            name="notes"
            placeholder="Admin approval or parent Partner approval"
            defaultValue={asText(data.notes || "")}
          />
        </div>
        <div className="field">
          <label>Status</label>
          <StaffSelect name="status">
            <option
              {...staffAttributes(
                selected?.status?.includes("Paused") ? "" : "selected",
              )}
            >
              Active
            </option>
            <option
              {...staffAttributes(
                selected?.status?.includes("Paused") ? "selected" : "",
              )}
            >
              Paused
            </option>
          </StaffSelect>
        </div>
        {staffChild(accessFields)}
        <div className="form-actions">
          <button className="btn btn-gold" type="submit">
            {staffChild(
              selected ? "Save partner profile" : "Create partner & login",
            )}
          </button>
          <button
            className="btn btn-danger"
            type="button"
            data-action="delete-form"
            {...staffAttributes(selected ? "" : "disabled")}
          >
            Delete
          </button>
        </div>
      </form>
    </aside>
  );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">PARTNER HIERARCHY</div>
          <h1>{"Partners & Co-Partners"}</h1>
          <p className="hint">
            Admin owns Partner rates. Co-Partners work beneath a named Partner,
            and their percentage is recorded as approved by that parent Partner.
          </p>
        </div>
        <div className="action-row">
          <button className="btn btn-gold" data-action="new-record">
            Register partner
          </button>
        </div>
      </section>
      <section className="insight-grid">
        {staffChild(
          insightCard("Partners", partners, "Rate set by Admin"),
        )}
        {staffChild(
          insightCard(
            "Co-Partners",
            records.filter((record) => !partners.includes(record)),
            "Rate set by parent Partner",
          ),
        )}
        {staffChild(
          insightCard(
            "Active partners",
            records.filter((record) => !/paused/i.test(record.status)),
            "Across the hierarchy",
          ),
        )}
        {staffChild(
          insightCard(
            "Payout records",
            state.records.filter(
              (record) => record.module === "franchise-partner-accounts",
            ),
            "Controlled by Admin",
          ),
        )}
      </section>
      <section className="workspace">
        {staffChild(form)}
        <article className="panel">
          <div className="panel-head">
            <div>
              <h2>Partner hierarchy and rate authority</h2>
              <div className="hint">
                The parent column makes the reporting and payout chain explicit.
              </div>
            </div>
          </div>
          <div className="panel-body">
            <div className="plot-table-wrap">
              <PagedTable className="plot-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>{"Parent / reporting to"}</th>
                    <th>Normal rate</th>
                    <th>Rate authority</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {staffChild(
                    rows || (
                      <tr>
                        <td colSpan="7" className="empty">
                          No partners or co-partners registered yet.
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </PagedTable>
            </div>
          </div>
        </article>
      </section>
    </StaffLayout>
  );
}

function PartnerPayouts({ module }) {
  const partners = (
    isIndividualPartner()
      ? [
          {
            title: state.user?.name || "My partner account",
            contact: state.user?.username || "",
            amount: "0",
          },
        ]
      : state.records.filter((record) => record.module === "franchise-partners")
  ).sort((a, b) => a.title.localeCompare(b.title));
  const selected = state.records.find(
    (record) => record.id === state.selectedId && record.module === module.id,
  );
  const data = partnerFinanceData(selected, partnerPayoutPrefix);
  const records = state.records
    .filter((record) => record.module === module.id)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const totalSales = records.reduce(
    (sum, record) =>
      sum +
      moneyValue(partnerFinanceData(record, partnerPayoutPrefix).saleAmount),
    0,
  );
  const totalPayout = records.reduce(
    (sum, record) => sum + moneyValue(record.amount),
    0,
  );
  const rows = staffList(
    records.map((record, index) => {
      const item = partnerFinanceData(record, partnerPayoutPrefix);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(record.contact)}</strong>
          </td>
          <td>{asText(record.reference || "—")}</td>
          <td>{staffChild(formatMoney(moneyValue(item.saleAmount)))}</td>
          <td>{asText(item.mode === "manual" ? "Manual" : "Normal")}</td>
          <td>{asText(item.percentage || "0")}%</td>
          <td>
            <strong>
              {staffChild(formatMoney(moneyValue(record.amount)))}
            </strong>
          </td>
          <td>
            <button
              className="btn btn-soft btn-small"
              data-action="edit"
              data-id={asText(record.id)}
            >
              Edit
            </button>
          </td>
        </tr>
      );
    }),
  );
  const mode = data.mode || state.partnerPayoutMode || "normal";
  const options = staffList(
    partners.map((person) => (
      <option
        value={asText(person.title)}
        data-rate={asText(String(person.amount || "0").replace(/[^0-9.]/g, ""))}
        {...staffAttributes(
          selected?.contact === person.title ? "selected" : "",
        )}
      >
        {asText(person.title)}
      </option>
    )),
  );
  const form = (
    <aside className="form-panel">
      <div className="form-head">
        <h2>{staffChild(selected ? "Edit payout" : "New sale payout")}</h2>
        <p>
          Normal uses the fixed percentage. Manual calculates the percentage
          from the amount approved by the administrator.
        </p>
      </div>
      <form id="payoutForm" className="form-body">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <input type="hidden" name="mode" defaultValue={asText(mode)} />
        <div className="form-actions mt-0!">
          <button
            className={
              "btn " + staffText(mode === "normal" ? "btn-gold" : "btn-soft")
            }
            type="button"
            data-action="payout-mode"
            data-mode="normal"
          >
            Normal fixed %
          </button>
          <button
            className={
              "btn " + staffText(mode === "manual" ? "btn-gold" : "btn-soft")
            }
            type="button"
            data-action="payout-mode"
            data-mode="manual"
          >
            Manual amount
          </button>
        </div>
        <div className="field">
          <label htmlFor="payoutPartner">Partner</label>
          <StaffSelect id="payoutPartner" name="partner" required>
            <option value="">Select partner</option>
            {staffChild(options)}
          </StaffSelect>
        </div>
        <div className="field">
          <label htmlFor="payoutTitle">Sale description</label>
          <input
            id="payoutTitle"
            name="title"
            required
            defaultValue={asText(selected?.title || "")}
            placeholder="Buyer / commission description"
          />
        </div>
        <div className="field">
          <label htmlFor="payoutReference">
            {"Project / plot / sale reference"}
          </label>
          <input
            id="payoutReference"
            name="reference"
            defaultValue={asText(selected?.reference || "")}
            placeholder="Project and plot number"
          />
        </div>
        <div className="field">
          <label htmlFor="payoutSale">Total sale amount</label>
          <input
            id="payoutSale"
            name="saleAmount"
            type="number"
            min="0"
            step="0.01"
            defaultValue={asText(data.saleAmount || "")}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="payoutRate">Percentage</label>
          <input
            id="payoutRate"
            name="percentage"
            type="number"
            min="0"
            step="0.01"
            defaultValue={asText(data.percentage || "")}
            {...staffAttributes(mode === "manual" ? "readonly" : "required")}
          />
          <span className="field-help">
            Normal rate comes from the partner registration.
          </span>
        </div>
        <div className="field">
          <label htmlFor="payoutManual">Manual approved amount</label>
          <input
            id="payoutManual"
            name="manualAmount"
            type="number"
            min="0"
            step="0.01"
            defaultValue={asText(data.manualAmount || "")}
            {...staffAttributes(mode === "normal" ? "readonly" : "required")}
          />
        </div>
        <div className="field">
          <label htmlFor="payoutAmount">Calculated payout</label>
          <input
            id="payoutAmount"
            name="amount"
            readOnly
            defaultValue={asText(selected?.amount || "")}
          />
        </div>
        <div className="field">
          <label htmlFor="payoutNotes">{"Notes / approval"}</label>
          <textarea
            id="payoutNotes"
            name="notes"
            placeholder="Admin approval, special rate, or reason"
            defaultValue={asText(data.notes || "")}
          />
        </div>
        <div className="form-actions">
          <button className="btn btn-gold" type="submit">
            Save payout
          </button>
          <button
            className="btn btn-danger"
            type="button"
            data-action="delete-form"
            {...staffAttributes(selected ? "" : "disabled")}
          >
            Delete
          </button>
        </div>
      </form>
    </aside>
  );
  const payoutActions = isAccount() ? (
    <button className="btn btn-gold" data-action="new-record">
      Add payout
    </button>
  ) : (
    <>
      <button
        className="btn btn-outline"
        data-action="switch"
        data-module="franchise-partners"
      >
        Add Partner
      </button>
      <button className="btn btn-gold" data-action="new-record">
        Add payout
      </button>
    </>
  );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">PARTNER PAYOUTS</div>
          <h1>{"Partner account & payout"}</h1>
          <p className="hint">
            Use Normal for the registered fixed rate; use Manual when the
            administrator approves a different amount for a higher or special
            sale.
          </p>
        </div>
        <div className="action-row">{staffChild(payoutActions)}</div>
      </section>
      <section className="insight-grid">
        {staffChild(
          insightCard(
            "Registered partners",
            partners,
            "Fixed rates saved on profile",
          ),
        )}
        {staffChild(
          insightCard(
            "Recorded sales",
            formatMoney(totalSales),
            "Sale amount across payouts",
            records.map((record) => ({ record, value: formatMoney(moneyValue(partnerFinanceData(record, partnerPayoutPrefix).saleAmount)) })),
          ),
        )}
        {staffChild(
          insightCard(
            "Payout payable",
            formatMoney(totalPayout),
            "Before transaction payments",
            records,
          ),
        )}
        {staffChild(
          insightCard("Payout records", records, "Normal and manual"),
        )}
      </section>
      <section className="workspace">
        {staffChild(form)}
        <article className="panel">
          <div className="panel-head">
            <div>
              <h2>Sale-wise payout account</h2>
              <div className="hint">
                Manual entries show the automatically calculated effective
                percentage.
              </div>
            </div>
          </div>
          <div className="panel-body">
            <div className="plot-table-wrap">
              <PagedTable className="plot-table">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Partner</th>
                    <th>{"Project / plot"}</th>
                    <th>Sale amount</th>
                    <th>Type</th>
                    <th>Rate</th>
                    <th>Payout</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {staffChild(
                    rows || (
                      <tr>
                        <td colSpan="8" className="empty">
                          No payouts saved yet.
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </PagedTable>
            </div>
          </div>
        </article>
      </section>
    </StaffLayout>
  );
}

function FranchisePartnerAccounts({ module }) {
  const partners = state.records
    .filter((record) => record.module === "franchise-partners")
    .sort((a, b) => a.title.localeCompare(b.title));
  const selected = state.records.find(
    (record) => record.id === state.selectedId && record.module === module.id,
  );
  const records = state.records
    .filter((record) => record.module === module.id)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const totalPaid = records
    .filter((record) => record.status === "Paid to partner")
    .reduce((sum, record) => sum + moneyValue(record.amount), 0);
  const totalReceived = records
    .filter((record) => record.status === "Received from partner")
    .reduce((sum, record) => sum + moneyValue(record.amount), 0);
  const accountRows = staffList(
    partners.map((partner) => {
      const entries = records.filter(
        (record) => record.contact === partner.title,
      );
      const paid = entries
        .filter((record) => record.status === "Paid to partner")
        .reduce((sum, record) => sum + moneyValue(record.amount), 0);
      const received = entries
        .filter((record) => record.status === "Received from partner")
        .reduce((sum, record) => sum + moneyValue(record.amount), 0);
      return (
        <tr>
          <td>
            <strong>{asText(partner.title)}</strong>
            <div className="record-info">
              {asText(partner.contact || partner.reference || "Partner record")}
            </div>
          </td>
          <td>{staffChild(formatMoney(received))}</td>
          <td>{staffChild(formatMoney(paid))}</td>
          <td>
            <strong>{staffChild(formatMoney(paid - received))}</strong>
          </td>
          <td>{staffChild(entries.length)}</td>
        </tr>
      );
    }),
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
  const partnerOptions = staffList(
    partners.map((partner) => (
      <option
        value={asText(partner.title)}
        {...staffAttributes(
          selected?.contact === partner.title ? "selected" : "",
        )}
      >
        {asText(partner.title)}
      </option>
    )),
  );
  const form = (
    <aside className="form-panel">
      <div className="form-head">
        <h2>
          {staffChild(selected ? "Edit account entry" : "New account entry")}
        </h2>
        <p>Record whether money was received from or paid to an partner.</p>
      </div>
      <form id="recordForm" className="form-body">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <input type="hidden" name="module" defaultValue={asText(module.id)} />
        <div className="field">
          <label htmlFor="title">{"Sale / payment description"}</label>
          <input
            id="title"
            name="title"
            required
            defaultValue={asText(selected?.title || "")}
            placeholder="e.g. Green Valley Plot 24 commission"
          />
        </div>
        <div className="field">
          <label htmlFor="contact">Partner</label>
          <StaffSelect id="contact" name="contact" required>
            <option value="">Select partner</option>
            {staffChild(partnerOptions)}
          </StaffSelect>
          <span className="field-help">
            Add the partner first if their name is not listed.
          </span>
        </div>
        <div className="field">
          <label htmlFor="reference">Sale, receipt or payment reference</label>
          <input
            id="reference"
            name="reference"
            defaultValue={asText(selected?.reference || "")}
            placeholder="Plot, receipt, UPI or cheque number"
          />
        </div>
        <div className="field">
          <label htmlFor="amount">Amount</label>
          <input
            id="amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={asText(selected?.amount || "")}
            placeholder="0.00"
          />
        </div>
        <div className="field">
          <label htmlFor="status">Money direction</label>
          <StaffSelect id="status" name="status">
            {staffChild(options)}
          </StaffSelect>
        </div>
        <div className="field">
          <label htmlFor="notes">Notes</label>
          <textarea
            id="notes"
            name="notes"
            placeholder="Add sale, payment date, mode, or any supporting detail"
            defaultValue={asText(selected?.notes || "")}
          />
        </div>
        <div className="form-actions">
          <button className="btn btn-gold" type="submit">
            Save account entry
          </button>
          <button
            className="btn btn-danger"
            type="button"
            data-action="delete-form"
            {...staffAttributes(selected ? "" : "disabled")}
          >
            Delete
          </button>
          <button
            className="btn btn-outline"
            type="button"
            data-action="new-record"
          >
            Clear form
          </button>
        </div>
      </form>
    </aside>
  );
  const entryRows = staffList(
    records.map((record) => (
      <tr>
        <td>{staffChild(shortDate(record.updatedAt))}</td>
        <td>
          <strong>{asText(record.contact)}</strong>
        </td>
        <td>{asText(record.title)}</td>
        <td>{staffChild(recordStatus(record))}</td>
        <td>{staffChild(formatMoney(moneyValue(record.amount)))}</td>
        <td>{asText(record.reference || "—")}</td>
        <td>
          <button
            className="btn btn-soft btn-small"
            data-action="edit"
            data-id={asText(record.id)}
          >
            Edit
          </button>
        </td>
      </tr>
    )),
  );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">PARTNER ACCOUNT LEDGER</div>
          <h1>Partner accounts</h1>
          <p className="hint">
            See, for each partner, the money received from them and the money
            paid to them after a sale.
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-outline"
            data-action="switch"
            data-module="franchise-partners"
          >
            Add Partner
          </button>
          <button className="btn btn-gold" data-action="new-record">
            New account entry
          </button>
        </div>
      </section>
      <section className="insight-grid">
        {staffChild(
          insightCard(
            "Partners",
            partners,
            "Profiles in this franchise",
          ),
        )}
        {staffChild(
          insightCard(
            "Received from partners",
            formatMoney(totalReceived),
            "All saved ledger entries",
            records.filter((record) => record.status === "Received from partner"),
          ),
        )}
        {staffChild(
          insightCard(
            "Paid to partners",
            formatMoney(totalPaid),
            "All saved ledger entries",
            records.filter((record) => record.status === "Paid to partner"),
          ),
        )}
        {staffChild(
          insightCard(
            "Net paid",
            formatMoney(totalPaid - totalReceived),
            "Paid minus received",
            records,
          ),
        )}
      </section>
      <section className="panel mt-[20px]!">
        <div className="panel-head">
          <div>
            <h2>Partner-wise account summary</h2>
            <div className="hint">
              Net paid is money paid to the partner less money received from
              them.
            </div>
          </div>
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <PagedTable className="plot-table">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Received</th>
                  <th>Paid</th>
                  <th>Net paid</th>
                  <th>Entries</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  accountRows || (
                    <tr>
                      <td colSpan="5" className="empty">
                        No partners yet. Add an partner to start maintaining
                        their account.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </PagedTable>
          </div>
        </div>
      </section>
      <section className="workspace mt-[20px]!">
        {staffChild(form)}
        <article className="panel">
          <div className="records-top">
            <div>
              <h2>All account entries</h2>
              <div className="hint">
                {staffChild(records.length)}
                {" payment record"}
                {staffChild(records.length === 1 ? "" : "s")}
                {" saved"}
              </div>
            </div>
          </div>
          <div className="panel-body">
            <div className="plot-table-wrap">
              <PagedTable className="plot-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Partner</th>
                    <th>Description</th>
                    <th>Direction</th>
                    <th>Amount</th>
                    <th>Reference</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {staffChild(
                    entryRows || (
                      <tr>
                        <td colSpan="7" className="empty">
                          No account entries yet.
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </PagedTable>
            </div>
          </div>
        </article>
      </section>
    </StaffLayout>
  );
}

function PartnerTransactions({ module }) {
  const partners = (
    isIndividualPartner()
      ? [
          {
            title: state.user?.name || "My partner account",
            contact: state.user?.username || "",
            amount: "0",
          },
        ]
      : state.records.filter((record) => record.module === "franchise-partners")
  ).sort((a, b) => a.title.localeCompare(b.title));
  const selected = state.records.find(
    (record) => record.id === state.selectedId && record.module === module.id,
  );
  const data = partnerFinanceData(selected, partnerTransactionPrefix);
  const records = state.records
    .filter((record) => record.module === module.id)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const gross = records.reduce(
      (sum, record) =>
        sum +
        moneyValue(
          partnerFinanceData(record, partnerTransactionPrefix).grossAmount,
        ),
      0,
    ),
    tds = records.reduce((sum, record) => sum + brokerageTdsAmount(record), 0),
    paid = records.reduce((sum, record) => sum + brokerageNetAmount(record), 0);
  const options = staffList(
    partners.map((person) => (
      <option
        value={asText(person.title)}
        {...staffAttributes(
          selected?.contact === person.title ? "selected" : "",
        )}
      >
        {asText(person.title)}
      </option>
    )),
  );
  const rows = staffList(
    records.map((record, index) => {
      const item = partnerFinanceData(record, partnerTransactionPrefix);
      return (
        <tr>
          <td>{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(record.contact)}</strong>
          </td>
          <td>{asText(item.mode || "—")}</td>
          <td>{asText(showDate(item.date) || "—")}</td>
          <td>{staffChild(formatMoney(moneyValue(item.grossAmount)))}</td>
          <td>{staffChild(formatMoney(brokerageTdsAmount(record)))}</td>
          <td>
            <strong>
              {staffChild(formatMoney(brokerageNetAmount(record)))}
            </strong>
          </td>
          <td>{asText(record.reference || "—")}</td>
          <td>
            <button
              className="btn btn-outline btn-small"
              data-action="partner-transaction-pdf"
              data-id={asText(record.id)}
            >
              PDF
            </button>
          </td>
        </tr>
      );
    }),
  );
  const fixedTds = data.grossAmount
      ? ((moneyValue(data.grossAmount) * brokerageTdsPercent) / 100).toFixed(2)
      : "0.00",
    fixedNet = data.grossAmount
      ? (moneyValue(data.grossAmount) - Number(fixedTds)).toFixed(2)
      : "";
  const form = (
    <aside className="form-panel">
      <div className="form-head">
        <h2>
          {staffChild(
            selected ? "Edit brokerage payment" : "New brokerage payment",
          )}
        </h2>
        <p>
          A fixed 5% TDS is deducted from every brokerage payment before net
          payment is released.
        </p>
      </div>
      <form id="partnerTransactionForm" className="form-body">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="field">
          <label>Partner</label>
          <StaffSelect name="partner" required>
            <option value="">Select partner</option>
            {staffChild(options)}
          </StaffSelect>
        </div>
        <div className="field">
          <label>Brokerage description</label>
          <input
            name="title"
            required
            defaultValue={asText(selected?.title || "")}
            placeholder="Plot brokerage payment"
          />
        </div>
        <div className="field">
          <label>Payment mode</label>
          <StaffSelect name="mode">
            <option
              {...staffAttributes(data.mode === "Cash" ? "selected" : "")}
            >
              Cash
            </option>
            <option
              {...staffAttributes(data.mode === "Cheque" ? "selected" : "")}
            >
              Cheque
            </option>
            <option
              {...staffAttributes(
                data.mode === "RTGS / NEFT" ? "selected" : "",
              )}
            >
              {"RTGS / NEFT"}
            </option>
            <option {...staffAttributes(data.mode === "UPI" ? "selected" : "")}>
              UPI
            </option>
          </StaffSelect>
        </div>
        <div className="field">
          <label>Payment date</label>
          <input
            name="date"
            type="date"
            defaultValue={asText(data.date || todayInputValue())}
            required
          />
        </div>
        <div className="field">
          <label>Gross brokerage amount</label>
          <input
            name="grossAmount"
            data-transaction-gross=""
            type="number"
            min="0"
            step="0.01"
            defaultValue={asText(data.grossAmount || "")}
            required
          />
        </div>
        <div className="field">
          <label>Fixed TDS %</label>
          <input
            name="tdsPercent"
            readOnly
            defaultValue={staffText(brokerageTdsPercent)}
          />
          <span className="field-help">Fixed for every brokerage payment.</span>
        </div>
        <div className="field">
          <label>TDS amount</label>
          <input
            name="tdsAmount"
            data-transaction-tds-amount=""
            readOnly
            defaultValue={asText(fixedTds)}
          />
        </div>
        <div className="field">
          <label>Net brokerage payable</label>
          <input
            name="amount"
            data-transaction-net=""
            readOnly
            defaultValue={asText(fixedNet)}
          />
        </div>
        <div className="field">
          <label>{"Cheque / RTGS / UTR reference"}</label>
          <input
            name="reference"
            defaultValue={asText(selected?.reference || "")}
          />
        </div>
        <div className="field">
          <label>Remark</label>
          <textarea name="notes" defaultValue={asText(data.notes || "")} />
        </div>
        <div className="form-actions">
          <button className="btn btn-gold" type="submit">
            Save brokerage payment
          </button>
          {staffChild(
            selected ? (
              <button
                className="btn btn-soft"
                type="button"
                data-action="partner-transaction-pdf"
                data-id={asText(selected.id)}
              >
                Download TDS PDF
              </button>
            ) : (
              ""
            ),
          )}
          <button
            className="btn btn-danger"
            type="button"
            data-action="delete-form"
            {...staffAttributes(selected ? "" : "disabled")}
          >
            Delete
          </button>
        </div>
      </form>
    </aside>
  );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">PARTNER TRANSACTIONS</div>
          <h1>{"Brokerage payments & TDS"}</h1>
          <p className="hint">
            Every brokerage payment deducts fixed 5% TDS and calculates the
            exact net amount payable.
          </p>
        </div>
        <div className="action-row">
          <button className="btn btn-gold" data-action="new-record">
            Add brokerage payment
          </button>
        </div>
      </section>
      <section className="insight-grid">
        {staffChild(
          insightCard(
            "Brokerage payments",
            records,
            "Saved payment entries",
          ),
        )}
        {staffChild(
          insightCard("Gross brokerage", formatMoney(gross), "Before 5% TDS",
            records.map((record) => ({ record, value: formatMoney(moneyValue(partnerFinanceData(record, partnerTransactionPrefix).grossAmount)) }))),
        )}
        {staffChild(
          insightCard(
            "TDS deducted",
            formatMoney(tds),
            "Fixed 5% across payments",
            records.map((record) => ({ record, value: formatMoney(brokerageTdsAmount(record)) })),
          ),
        )}
        {staffChild(
          insightCard("Net paid", formatMoney(paid), "Amount released",
            records.map((record) => ({ record, value: formatMoney(brokerageNetAmount(record)) }))),
        )}
      </section>
      <section className="workspace">
        {staffChild(form)}
        <article className="panel">
          <div className="panel-head">
            <div>
              <h2>Brokerage payment history</h2>
              <div className="hint">
                Every voucher includes the gross brokerage, fixed TDS, and net
                payment.
              </div>
            </div>
          </div>
          <div className="panel-body">
            <div className="plot-table-wrap">
              <PagedTable className="plot-table">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Partner</th>
                    <th>Mode</th>
                    <th>Date</th>
                    <th>Gross brokerage</th>
                    <th>TDS (5%)</th>
                    <th>Net payable</th>
                    <th>Reference</th>
                    <th>PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {staffChild(
                    rows || (
                      <tr>
                        <td colSpan="9" className="empty">
                          No brokerage payments saved yet.
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </PagedTable>
            </div>
          </div>
        </article>
      </section>
    </StaffLayout>
  );
}

function downloadPartnerTransactionPdf(id) {
  const record = state.records.find(
    (item) =>
      item.id === id && item.module === "franchise-partner-transactions",
  );
  if (!record) {
    showNotice("This brokerage payment could not be found.", "error");
    return;
  }
  const data = partnerFinanceData(record, partnerTransactionPrefix),
    value = (item) =>
      item === undefined || item === null || item === "" ? "—" : esc(item);
  const fields = [
    ["Voucher no.", record.id],
    ["Partner", record.contact],
    ["Brokerage description", record.title],
    ["Payment date", data.date],
    ["Payment mode", data.mode],
    ["Gross brokerage", moneyValue(data.grossAmount), true],
    ["TDS rate", `${brokerageTdsPercent}% (fixed)`],
    ["TDS deducted", brokerageTdsAmount(record), true],
    ["Net brokerage paid", brokerageNetAmount(record), true],
    ["Reference", record.reference],
    ["Remark", data.notes],
  ];
  const rows = fields
    .map(([label, item, isAmount]) =>
      `<tr><th>${esc(label)}</th><td>${isAmount ? printMoneyHtml(item) : value(item)}</td></tr>`,
    )
    .join("");
  const popup = window.open("", "_blank", "width=860,height=760");
  if (!popup) {
    showNotice(
      "Your browser blocked the TDS PDF window. Please allow pop-ups and try again.",
      "error",
    );
    return;
  }
  popup.document.open();
  popup.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Brokerage TDS Voucher ${esc(record.id)}</title><style>${recordStyles}</style></head><body><header class="head"><div class="brand">JIGYASA GROUP OF COMPANIES</div><h1 class="title">Brokerage Payment & TDS Voucher</h1><div class="sub">Generated ${esc(new Date().toLocaleString("en-IN"))} · Fixed TDS rate: ${brokerageTdsPercent}%</div></header><table><tbody>${rows}</tbody></table><footer class="foot">This voucher records the 5% TDS deduction from the gross brokerage. In the print dialog, choose “Save as PDF” to download it.</footer></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.print();
}

export {
  PartnerDashboard,
  PartnerSaleReport,
  PartnerManagement,
  PartnerPayouts,
  PartnerTransactions,
  partnerFinanceData,
  partnerProfilePrefix,
  brokerageTdsPercent,
  partnerPayoutPrefix,
  partnerTransactionPrefix,
  downloadPartnerTransactionPdf,
};
