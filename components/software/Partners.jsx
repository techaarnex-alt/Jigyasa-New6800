import { state } from "./state.js";
import {
  plotRecords,
  plotData,
  normalizePlotStatus,
  plotFinancials,
  displayMoney,
} from "./Plots.jsx";
import { esc, api, showNotice } from "./session.js";
import {
  asText,
  staffChild,
  staffList,
  staffText,
  staffAttributes,
  StaffSelect,
} from "./viewProps.jsx";
import { recordStatus, formatMoney, shortDate } from "./Dashboard.jsx";
import { isAdmin } from "./navigation.js";
import { renderApp } from "./screens.jsx";

function partnerRecords() {
  return state.records.filter(
    (record) => record.module === "partner-management",
  );
}

function partnerCommissionEntries() {
  const partners = new Map(
    partnerRecords().map((record) => [record.id, record]),
  );
  return plotRecords()
    .map((record) => {
      const data = plotData(record);
      const partner = partners.get(data.partnerId);
      const status = normalizePlotStatus(data.status);
      if (
        data.commissionSource === "sales" ||
        !partner ||
        !["Booked", "Sold"].includes(status)
      )
        return null;
      const financial = plotFinancials(data);
      return {
        partner,
        partnerData: partnerData(partner),
        plot: record,
        data,
        financial,
        status,
        date: data.bookingDate || record.updatedAt || record.createdAt,
      };
    })
    .filter((entry) => entry && entry.partner && entry.partner.id);
}

function filteredPartnerCommissionEntries() {
  const query = String(state.partnerFilter.query || "")
    .trim()
    .toLowerCase();
  return partnerCommissionEntries().filter((entry) => {
    const date = new Date(entry.date || 0);
    if (
      state.partnerFilter.partner &&
      entry.partner.id !== state.partnerFilter.partner
    )
      return false;
    if (
      state.partnerFilter.from &&
      date < new Date(`${state.partnerFilter.from}T00:00:00`)
    )
      return false;
    if (
      state.partnerFilter.to &&
      date > new Date(`${state.partnerFilter.to}T23:59:59.999`)
    )
      return false;
    return (
      !query ||
      [
        entry.partner.id,
        entry.partner.title,
        entry.data.project,
        entry.data.block,
        entry.data.number,
        entry.status,
        entry.data.buyerName,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  });
}

function partnerFilterValue(name) {
  return esc(state.partnerFilter[name] || "");
}

function partnerOptions() {
  return (
    <>
      <option value="">Select partner</option>
      {staffChild(
        staffList(
          partnerRecords().map((record) => (
            <option
              value={asText(record.id)}
              {...staffAttributes(
                state.partnerFilter.partner === record.id ? "selected" : "",
              )}
            >
              {asText(record.title || record.id)}
            </option>
          )),
        ),
      )}
    </>
  );
}

function withinPartnerDateRange(record) {
  const value = new Date(record.updatedAt || record.createdAt || 0);
  if (
    state.partnerFilter.from &&
    value < new Date(`${state.partnerFilter.from}T00:00:00`)
  )
    return false;
  if (
    state.partnerFilter.to &&
    value > new Date(`${state.partnerFilter.to}T23:59:59.999`)
  )
    return false;
  return true;
}

function filteredPartnerRecords(mode = "directory") {
  const query = String(state.partnerFilter.query || "")
    .trim()
    .toLowerCase();
  return partnerRecords().filter((record) => {
    if (!withinPartnerDateRange(record)) return false;
    if (
      mode === "ledger" &&
      state.partnerFilter.partner &&
      record.id !== state.partnerFilter.partner
    )
      return false;
    if (!query) return true;
    const type = state.partnerFilter.searchType || "All";
    const values =
      type === "ID / Name"
        ? [record.id, record.title, record.contact]
        : type === "Reference by"
          ? [record.reference]
          : type === "Status"
            ? [record.status]
            : [
                record.id,
                record.title,
                record.contact,
                record.reference,
                record.status,
                record.notes,
              ];
    return values.join(" ").toLowerCase().includes(query);
  });
}

function PartnerDirectoryFilters() {
  const type = state.partnerFilter.searchType || "All";
  return (
    <section className="ledger-filter">
      <label htmlFor="partner-search-type">
        <span>Select search type</span>
        <StaffSelect id="partner-search-type" data-partner-filter="searchType">
          <option {...staffAttributes(type === "All" ? "selected" : "")}>
            All
          </option>
          <option {...staffAttributes(type === "ID / Name" ? "selected" : "")}>
            {"ID / Name"}
          </option>
          <option
            {...staffAttributes(type === "Reference by" ? "selected" : "")}
          >
            Reference by
          </option>
          <option {...staffAttributes(type === "Status" ? "selected" : "")}>
            Status
          </option>
        </StaffSelect>
      </label>
      <label htmlFor="partner-search-query">
        <span>Enter search</span>
        <input
          id="partner-search-query"
          data-partner-filter="query"
          defaultValue={staffText(partnerFilterValue("query"))}
          placeholder="Name, ID, reference, or status"
        />
      </label>
      <label htmlFor="partner-from">
        <span>From</span>
        <input
          id="partner-from"
          type="date"
          data-partner-filter="from"
          defaultValue={staffText(partnerFilterValue("from"))}
        />
      </label>
      <label htmlFor="partner-to">
        <span>To</span>
        <input
          id="partner-to"
          type="date"
          data-partner-filter="to"
          defaultValue={staffText(partnerFilterValue("to"))}
        />
      </label>
      <div className="ledger-filter-actions">
        <button className="btn btn-soft" data-action="partner-filter-apply">
          Search
        </button>
        <button
          className="btn btn-outline"
          data-action="partner-view"
          data-view="add-partner"
        >
          Add New
        </button>
        <button className="btn btn-gold" data-action="partner-filter-all">
          All
        </button>
      </div>
    </section>
  );
}

function LedgerFilters() {
  return (
    <section className="ledger-filter">
      <label htmlFor="ledger-partner">
        <span>Partner</span>
        <StaffSelect id="ledger-partner" data-partner-filter="partner">
          {staffChild(partnerOptions())}
        </StaffSelect>
      </label>
      <label htmlFor="ledger-from">
        <span>From</span>
        <input
          id="ledger-from"
          type="date"
          data-partner-filter="from"
          defaultValue={staffText(partnerFilterValue("from"))}
        />
      </label>
      <label htmlFor="ledger-to">
        <span>To</span>
        <input
          id="ledger-to"
          type="date"
          data-partner-filter="to"
          defaultValue={staffText(partnerFilterValue("to"))}
        />
      </label>
      <label htmlFor="ledger-search">
        <span>Enter search</span>
        <input
          id="ledger-search"
          data-partner-filter="query"
          defaultValue={staffText(partnerFilterValue("query"))}
          placeholder="Partner or description"
        />
      </label>
      <div className="ledger-filter-actions">
        <button className="btn btn-soft" data-action="partner-filter-apply">
          Search
        </button>
        <button className="btn btn-gold" data-action="partner-filter-reset">
          Reset
        </button>
        <button className="btn btn-outline" data-action="partner-filter-all">
          All
        </button>
      </div>
    </section>
  );
}

function PartnerDirectory() {
  const records = filteredPartnerRecords();
  const rows = staffList(
    records.map((record, index) => {
      const data = partnerData(record);
      const linkedPlots = partnerCommissionEntries().filter(
        (entry) => entry.partner.id === record.id,
      ).length;
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td className="muted">
            {asText(data.profilePhoto || "Not uploaded")}
          </td>
          <td>
            <strong>
              {asText(record.id)}
              {" · "}
              {asText(record.title || "Partner")}
            </strong>
          </td>
          <td>{asText(record.reference || "—")}</td>
          <td>
            {staffChild(linkedPlots)}
            {" booked / sold plot"}
            {staffChild(linkedPlots === 1 ? "" : "s")}
          </td>
          <td>{staffChild(recordStatus(record))}</td>
          <td className="table-actions">
            <button
              className="btn btn-outline btn-small"
              data-action="partner-view"
              data-view="tentative-ledger"
              data-partner={asText(record.id)}
            >
              Ledger
            </button>
            <button
              className="btn btn-soft btn-small"
              data-action="partner-edit"
              data-id={asText(record.id)}
            >
              Edit
            </button>
          </td>
        </tr>
      );
    }),
  );
  const table = records.length ? (
    <div className="plot-table-wrap">
      <table className="plot-table">
        <thead>
          <tr>
            <th>S. No.</th>
            <th>Profile photo</th>
            <th>{"ID / Name"}</th>
            <th>Reference by</th>
            <th>Linked plots</th>
            <th>Status</th>
            <th className="table-actions">Actions</th>
          </tr>
        </thead>
        <tbody>{staffChild(rows)}</tbody>
      </table>
    </div>
  ) : (
    emptyPartnerList(
      state.partnerFilter.query
        ? "No partners match your search."
        : "No partners have been saved yet.",
      "add-partner",
      "Add partner",
    )
  );
  return (
    <section>
      <div className="page-head mb-[16px]!">
        <div>
          <h2>View partner</h2>
          <p className="hint">
            Search the partner records already saved in the dashboard.
          </p>
        </div>
      </div>
      {staffChild(<PartnerDirectoryFilters />)}
      {staffChild(table)}
    </section>
  );
}

function isDebitPartnerEntry(record) {
  return /debit|withdraw|paid|expense/i.test(
    [record.status, record.reference, record.notes].join(" "),
  );
}

function PartnerLedger({ kind }) {
  const entries = filteredPartnerCommissionEntries();
  const credit = entries.reduce(
    (total, entry) => total + entry.financial.partnerCommission,
    0,
  );
  const rows = staffList(
    entries.map((entry, index) => (
      <tr>
        <td className="muted">{staffChild(index + 1)}</td>
        <td>
          <strong>
            {asText(entry.partner.id)}
            {" · "}
            {asText(entry.partner.title || "Partner")}
          </strong>
        </td>
        <td>{staffChild(formatMoney(entry.financial.partnerCommission))}</td>
        <td>₹0</td>
        <td>
          {asText(
            `${entry.status} · Plot ${entry.data.number} · ${entry.data.project}/${entry.data.block} · Sale ${displayMoney(entry.financial.saleValue)}`,
          )}
        </td>
        <td>{asText(entry.data.bookingDate || shortDate(entry.date))}</td>
      </tr>
    )),
  );
  const label = kind === "wallet" ? "Wallet ledger" : "Tentative ledger";
  const table = entries.length ? (
    <div className="plot-table-wrap">
      <table className="plot-table">
        <thead>
          <tr>
            <th>S. No.</th>
            <th>{"Partner ID / Name"}</th>
            <th>Credit</th>
            <th>Debit</th>
            <th>Description</th>
            <th>Receive</th>
          </tr>
        </thead>
        <tbody>{staffChild(rows)}</tbody>
      </table>
    </div>
  ) : (
    emptyPartnerList(
      "No booked or sold partner plots match the selected filters.",
      "view-partner",
      "View partner",
    )
  );
  return (
    <section>
      <div className="page-head mb-[16px]!">
        <div>
          <h2>{staffChild(label)}</h2>
          <p className="hint">
            {"Commission from connected booked and sold plots · Credit: "}
            {staffChild(formatMoney(credit))}
            {" · Debit: ₹0 · Balance: "}
            {staffChild(formatMoney(credit))}
          </p>
        </div>
      </div>
      {staffChild(<LedgerFilters />)}
      {staffChild(table)}
    </section>
  );
}

function BusinessIncome() {
  const entries = filteredPartnerCommissionEntries();
  const totals = new Map();
  entries.forEach((entry) => {
    const current = totals.get(entry.partner.id) || {
      partner: entry.partner,
      sale: 0,
      income: 0,
    };
    current.sale += entry.financial.saleValue;
    current.income += entry.financial.partnerCommission;
    totals.set(entry.partner.id, current);
  });
  const rows = staffList(
    [...totals.values()].map((entry, index) => (
      <tr>
        <td className="muted">{staffChild(index + 1)}</td>
        <td>
          <strong>
            {asText(entry.partner.id)}
            {" · "}
            {asText(entry.partner.title || "Partner")}
          </strong>
        </td>
        <td>{staffChild(formatMoney(entry.sale))}</td>
        <td>₹0</td>
        <td>{staffChild(formatMoney(entry.sale))}</td>
        <td>{staffChild(formatMoney(entry.income))}</td>
        <td>₹0</td>
        <td>{staffChild(formatMoney(entry.income))}</td>
        <td>{staffChild(formatMoney(entry.income))}</td>
      </tr>
    )),
  );
  const table = rows ? (
    <div className="plot-table-wrap">
      <table className="plot-table">
        <thead>
          <tr>
            <th>S. No.</th>
            <th>{"ID / Name"}</th>
            <th>Direct sale</th>
            <th>Team sale</th>
            <th>Total sale</th>
            <th>Direct income</th>
            <th>Team income</th>
            <th>Total income</th>
            <th>Wallet after withdraw</th>
          </tr>
        </thead>
        <tbody>{staffChild(rows)}</tbody>
      </table>
    </div>
  ) : (
    emptyPartnerList(
      "No booked or sold partner plots match the selected filters.",
      "view-partner",
      "View partner",
    )
  );
  return (
    <section>
      <div className="page-head mb-[16px]!">
        <div>
          <h2>{"View business / income"}</h2>
          <p className="hint">
            Direct sale and income are calculated from the plots assigned to
            each partner.
          </p>
        </div>
      </div>
      {staffChild(<LedgerFilters />)}
      {staffChild(table)}
    </section>
  );
}

const partnerPrefix = "PARTNER_FORM:";

const partnerViews = [
  ["overview", "Overview"],
  ["add-partner", "Add partner"],
  ["view-partner", "View partner"],
  ["tentative-ledger", "Tentative ledger"],
  ["wallet-ledger", "Wallet ledger"],
  ["business-income", "Business / income"],
];

function partnerData(record) {
  const fallback = {
    name: record?.title || "",
    referenceBy: record?.reference || "Company",
    profilePhoto: "",
    mobile: record?.contact || "",
    emergencyMobile: "",
    relativeEmergency: "",
    relation: "",
    relativeName: "",
    email: "",
    proofOfAddress: "",
    state: "",
    district: "",
    address: "",
    percent: String(record?.amount || "").replace(/[^\d.]/g, "") || "5",
    status: record?.status || "New",
    loginId: "",
  };
  if (String(record?.notes || "").startsWith(partnerPrefix)) {
    try {
      return {
        ...fallback,
        ...JSON.parse(record.notes.slice(partnerPrefix.length)),
      };
    } catch (_) {}
  }
  return fallback;
}

function partnerFormField(label, name, value = "", options = {}) {
  const full = options.full ? " full" : "";
  const required = options.required ? " required" : "";
  const type = options.type || "text";
  const placeholder = options.placeholder
    ? ` placeholder="${esc(options.placeholder)}"`
    : "";
  const id = `partner-${name}`;
  if (type === "textarea")
    return (
      <label className={"plot-field" + staffText(full)} htmlFor={staffText(id)}>
        <span>{asText(label)}</span>
        <textarea
          id={staffText(id)}
          name={asText(name)}
          {...staffAttributes(required)}
          {...staffAttributes(placeholder)}
          defaultValue={asText(value)}
        />
      </label>
    );
  return (
    <label className={"plot-field" + staffText(full)} htmlFor={staffText(id)}>
      <span>{asText(label)}</span>
      <input
        id={staffText(id)}
        name={asText(name)}
        type={asText(type)}
        defaultValue={asText(value)}
        {...staffAttributes(required)}
        {...staffAttributes(placeholder)}
      />
    </label>
  );
}

function partnerFormSelect(label, name, values, selected = "", options = {}) {
  const full = options.full ? " full" : "";
  const required = options.required ? " required" : "";
  const id = `partner-${name}`;
  return (
    <label className={"plot-field" + staffText(full)} htmlFor={staffText(id)}>
      <span>{asText(label)}</span>
      <StaffSelect
        id={staffText(id)}
        name={asText(name)}
        {...staffAttributes(required)}
      >
        {staffChild(
          staffList(
            values.map((value) => (
              <option
                value={asText(value)}
                {...staffAttributes(value === selected ? "selected" : "")}
              >
                {asText(value)}
              </option>
            )),
          ),
        )}
      </StaffSelect>
    </label>
  );
}

function emptyPartnerList(
  message,
  view = "add-partner",
  label = "Add partner",
) {
  return (
    <div className="empty">
      {asText(message)}
      <br />
      <button
        className="btn btn-soft btn-small mt-[12px]!"
        data-action="partner-view"
        data-view={staffText(view)}
      >
        {asText(label)}
      </button>
    </div>
  );
}

function partnerTabs() {
  const partnerTabs = isAdmin() ? (
    <>
      <button
        className="plot-tab"
        data-action="switch"
        data-module="franchise-partners"
      >
        {"Partners & Co-Partners"}
      </button>
      <button
        className="plot-tab"
        data-action="switch"
        data-module="franchise-partner-accounts"
      >
        {"Partner Account & Payout"}
      </button>
      <button
        className="plot-tab"
        data-action="switch"
        data-module="franchise-partner-transactions"
      >
        Partner Transactions
      </button>
    </>
  ) : (
    ""
  );
  return (
    <nav className="plot-tabs" aria-label="Partner management actions">
      {staffChild(
        staffList(
          partnerViews.map(([view, label]) => (
            <button
              className={
                "plot-tab " +
                staffText(state.partnerView === view ? "active" : "")
              }
              data-action="partner-view"
              data-view={staffText(view)}
            >
              {asText(label)}
            </button>
          )),
        ),
      )}
      {staffChild(partnerTabs)}
    </nav>
  );
}

function PartnerForm() {
  const selected = state.records.find(
    (record) =>
      record.id === state.selectedId && record.module === "partner-management",
  );
  const data = partnerData(selected);
  const referenceOptions = [
    "Company",
    ...partnerRecords()
      .filter((record) => record.id !== selected?.id)
      .map((record) => `${record.id} · ${record.title}`),
  ];
  if (data.referenceBy && !referenceOptions.includes(data.referenceBy))
    referenceOptions.push(data.referenceBy);
  const accessFields = selected ? (
    <label className="plot-field">
      <span>Partner login ID</span>
      <input
        defaultValue={asText(
          data.loginId || "Created before login IDs were required",
        )}
        readOnly
      />
      <span className="field-help">
        Passwords are managed by the partner after sign-in.
      </span>
    </label>
  ) : (
    <>
      {staffChild(
        partnerFormField("Partner login ID", "loginId", "", {
          required: true,
          placeholder: "e.g. rakesh.partner",
        }),
      )}
      {staffChild(
        partnerFormField("Temporary password", "initialPassword", "", {
          type: "password",
          required: true,
          placeholder: "8+ characters: upper, lower, number",
        }),
      )}
    </>
  );
  return (
    <section className="plot-form-layout">
      <form id="partnerForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="plot-form-head">
          <div>
            <h2>{staffChild(selected ? "Edit partner" : "Add partner")}</h2>
            <p>
              Enter the partner details, reference, contact, address, commission
              percentage, and login credentials.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              partnerFormField("Name", "name", data.name, {
                required: true,
                placeholder: "Enter partner name",
              }),
            )}
            {staffChild(
              partnerFormSelect(
                "Reference by",
                "referenceBy",
                referenceOptions,
                data.referenceBy,
              ),
            )}
            <label className="plot-field" htmlFor="partner-profile-photo">
              <span>Profile photo</span>
              <input
                id="partner-profile-photo"
                name="profilePhoto"
                type="file"
                accept="image/*"
              />
              <span className="field-help">
                {staffChild(
                  data.profilePhoto
                    ? `Selected: ${esc(data.profilePhoto)}`
                    : "Optional",
                )}
              </span>
            </label>
            {staffChild(
              partnerFormField("Mobile no.", "mobile", data.mobile, {
                required: true,
                type: "tel",
                placeholder: "Enter mobile number",
              }),
            )}
            {staffChild(
              partnerFormField(
                "Emergency mobile no.",
                "emergencyMobile",
                data.emergencyMobile,
                { type: "tel", placeholder: "Enter emergency number" },
              ),
            )}
            {staffChild(
              partnerFormField(
                "Relative emergency no.",
                "relativeEmergency",
                data.relativeEmergency,
                { type: "tel", placeholder: "Enter relative's number" },
              ),
            )}
            {staffChild(
              partnerFormSelect(
                "Relation",
                "relation",
                [
                  "Select relation",
                  "Father",
                  "Mother",
                  "Spouse",
                  "Brother",
                  "Sister",
                  "Other",
                ],
                data.relation || "Select relation",
              ),
            )}
            {staffChild(
              partnerFormField(
                "Relative name",
                "relativeName",
                data.relativeName,
                { placeholder: "Enter relative name" },
              ),
            )}
            {staffChild(
              partnerFormField("Email", "email", data.email, {
                type: "email",
                placeholder: "name@example.com",
              }),
            )}
            {staffChild(
              partnerFormField(
                "Proof of address",
                "proofOfAddress",
                data.proofOfAddress,
                { placeholder: "Document type or reference" },
              ),
            )}
            {staffChild(
              partnerFormSelect(
                "State",
                "state",
                [
                  "Select state",
                  "Uttar Pradesh",
                  "Delhi",
                  "Bihar",
                  "Madhya Pradesh",
                  "Other",
                ],
                data.state || "Select state",
              ),
            )}
            {staffChild(
              partnerFormField("District", "district", data.district, {
                placeholder: "Enter district",
              }),
            )}
            {staffChild(
              partnerFormField("Address", "address", data.address, {
                type: "textarea",
                full: true,
                placeholder: "Enter full address",
              }),
            )}
            {staffChild(
              partnerFormSelect(
                "Select percent",
                "percent",
                ["5", "6", "7", "8", "10", "12"],
                data.percent || "5",
              ),
            )}
            {staffChild(
              partnerFormSelect(
                "Status",
                "status",
                ["New", "Active", "Paused", "Closed"],
                data.status || "New",
              ),
            )}
            {staffChild(accessFields)}
          </div>
        </div>
        <div className="plot-form-actions">
          {staffChild(
            selected ? (
              <button
                className="btn btn-danger"
                type="button"
                data-action="delete-partner"
              >
                Delete partner
              </button>
            ) : (
              ""
            ),
          )}
          <button
            className="btn btn-outline"
            type="button"
            data-action="partner-reset"
          >
            Reset
          </button>
          <button className="btn btn-gold" type="submit">
            {staffChild(selected ? "Update partner" : "Create partner & login")}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Partner details</h3>
        <p>
          Every new partner receives their own Partner login. Give them the
          temporary password privately; they can change it after signing in.
        </p>
        <ul>
          <li>
            Reference by links the partner to the company or another partner.
          </li>
          <li>Commission percent is saved with the partner record.</li>
          <li>
            Uploaded photos are represented by their selected file name in this
            local version.
          </li>
        </ul>
      </aside>
    </section>
  );
}

function PartnerOverview() {
  const records = partnerRecords();
  const cards = [
    ["Add partner", "Create a complete partner record", "add-partner"],
    ["View partner", "Search and edit partner profiles", "view-partner"],
    ["Tentative ledger", "Review credits and debits", "tentative-ledger"],
    ["Business / income", "Review sales and wallet totals", "business-income"],
  ];
  const entries = partnerCommissionEntries();
  const sales = entries.reduce(
    (total, entry) => total + entry.financial.saleValue,
    0,
  );
  const commission = entries.reduce(
    (total, entry) => total + entry.financial.partnerCommission,
    0,
  );
  return (
    <section className="plot-overview">
      <div className="plot-overview-copy">
        <div className="eyebrow">{"PARTNER & COMMISSION CONTROL"}</div>
        <h2>Keep partner records and earnings connected.</h2>
        <p>
          Add a partner with the complete form, select that partner while adding
          a plot, then booked and sold plot values flow into the partner ledger
          and business income automatically.
        </p>
        <div className="insight-grid">
          <article className="insight-card">
            <div className="insight-label">Partners</div>
            <div className="insight-value">{staffChild(records.length)}</div>
            <div className="insight-note">Saved partner records</div>
          </article>
          <article className="insight-card">
            <div className="insight-label">Linked plots</div>
            <div className="insight-value">{staffChild(entries.length)}</div>
            <div className="insight-note">Booked or sold plots</div>
          </article>
          <article className="insight-card">
            <div className="insight-label">Direct sale</div>
            <div className="insight-value">
              {staffChild(formatMoney(sales))}
            </div>
            <div className="insight-note">From linked plots</div>
          </article>
          <article className="insight-card">
            <div className="insight-label">Commission</div>
            <div className="insight-value">
              {staffChild(formatMoney(commission))}
            </div>
            <div className="insight-note">Partner ledger credit</div>
          </article>
        </div>
      </div>
      <div className="plot-action-grid">
        {staffChild(
          staffList(
            cards.map(([title, note, view]) => (
              <button
                className="plot-action"
                data-action="partner-view"
                data-view={staffText(view)}
              >
                <strong>{asText(title)}</strong>
                <span>{asText(note)}</span>
              </button>
            )),
          ),
        )}
      </div>
    </section>
  );
}

async function savePartner() {
  const form = document.getElementById("partnerForm");
  if (!form.reportValidity()) return;
  const raw = Object.fromEntries(new FormData(form));
  const existing = state.records.find(
    (record) => record.id === raw.id && record.module === "partner-management",
  );
  const existingData = partnerData(existing);
  const photo =
    raw.profilePhoto &&
    typeof raw.profilePhoto === "object" &&
    raw.profilePhoto.name
      ? raw.profilePhoto.name
      : existingData.profilePhoto || "";
  const data = {
    name: raw.name.trim(),
    referenceBy: raw.referenceBy,
    profilePhoto: photo,
    mobile: raw.mobile,
    emergencyMobile: raw.emergencyMobile,
    relativeEmergency: raw.relativeEmergency,
    relation: raw.relation,
    relativeName: raw.relativeName,
    email: raw.email,
    proofOfAddress: raw.proofOfAddress,
    state: raw.state,
    district: raw.district,
    address: raw.address,
    percent: raw.percent,
    status: raw.status,
    loginId:
      existingData.loginId ||
      String(raw.loginId || "")
        .trim()
        .toLowerCase(),
  };
  const recordPayload = {
    id: raw.id,
    module: "partner-management",
    title: data.name,
    contact: [data.mobile, data.email].filter(Boolean).join(" · "),
    reference: data.referenceBy,
    amount: data.percent ? `${data.percent}%` : "",
    status: data.status,
    notes: `${partnerPrefix}${JSON.stringify(data)}`,
    kept: existing?.kept || false,
    locked: false,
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
          username: data.loginId,
          password: raw.initialPassword,
        }),
      });
  const index = state.records.findIndex(
    (record) => record.id === result.record.id,
  );
  if (index >= 0) state.records[index] = result.record;
  else state.records.unshift(result.record);
  state.selectedId = "";
  state.partnerView = "view-partner";
  renderApp();
  showNotice(
    raw.id
      ? "Partner updated and shown below."
      : `Partner and login ID “${result.user.username}” created. Share the temporary password privately.`,
  );
}

export { partnerRecords, partnerData, savePartner };
