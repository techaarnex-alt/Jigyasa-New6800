import { PagedTable } from "./Paged.jsx";
import { showDate } from "./cellValue.jsx";
import { state } from "./state.js";
import { asText, staffChild, staffList, staffText } from "./viewProps.jsx";

import { specialField, specialSelect } from "./Daybook.jsx";
import { todayInputValue } from "./Registration.jsx";
import { formatMoney, moneyValue } from "./Dashboard.jsx";
import { StaffLayout } from "./Layout.jsx";

const investorPrefix = "INVESTOR_PROFILE:";

const investorViews = [
  ["investor-profile", "Investor Profile"],
  ["payment-taken", "Payment Taken"],
  ["interest-schedule", "Interest Schedule"],
  ["payment-history", "Payment History"],
];

function investorData(record) {
  if (String(record?.notes || "").startsWith(investorPrefix)) {
    try {
      return JSON.parse(record.notes.slice(investorPrefix.length));
    } catch (_) {}
  }
  return {
    name: record?.title || "",
    mobile: record?.contact || "",
    investmentAmount: String(record?.amount || "").replace(/[^\d.]/g, ""),
    interestCycle: "Monthly",
  };
}

function investorRecords() {
  return state.records.filter((record) => record.module === "investor");
}

function investorTabs() {
  return (
    <nav className="plot-tabs" aria-label="Investor management actions">
      {staffChild(
        staffList(
          investorViews.map(([view, label]) => (
            <button
              className={
                "plot-tab " +
                staffText(state.investorView === view ? "active" : "")
              }
              data-action="investor-view"
              data-view={staffText(view)}
            >
              {asText(label)}
            </button>
          )),
        ),
      )}
    </nav>
  );
}

function InvestorForm() {
  const selected = state.records.find(
      (record) =>
        record.id === state.selectedId && record.module === "investor",
    ),
    data = investorData(selected);
  return (
    <section className="plot-form-layout">
      <form id="investorForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="plot-form-head">
          <div>
            <h2>
              {staffChild(selected ? "Edit Investor" : "Investor Details")}
            </h2>
            <p>
              Record the investment, payment taken details, account, UTR number,
              and interest schedule.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              specialField("Investor name", "name", data.name, {
                required: true,
              }),
            )}
            {staffChild(
              specialField("Mobile no.", "mobile", data.mobile, {
                type: "tel",
              }),
            )}
            {staffChild(
              specialField(
                "Total investment",
                "investmentAmount",
                data.investmentAmount,
                { type: "number", required: true },
              ),
            )}
            {staffChild(
              specialField(
                "Payment taken amount",
                "paymentAmount",
                data.paymentAmount,
                { type: "number" },
              ),
            )}
            {staffChild(
              specialField(
                "Payment date",
                "paymentDate",
                data.paymentDate || todayInputValue(),
                { type: "date" },
              ),
            )}
            {staffChild(
              specialField("Payment time", "paymentTime", data.paymentTime, {
                type: "time",
              }),
            )}
            {staffChild(
              specialField("UTR no.", "utrNumber", data.utrNumber, {
                placeholder: "Bank UTR / transaction number",
              }),
            )}
            {staffChild(
              specialSelect(
                "Account",
                "accountType",
                ["Company Account", "Personal Account"],
                data.accountType || "Company Account",
              ),
            )}
            {staffChild(
              specialField(
                "Interest rate (%)",
                "interestRate",
                data.interestRate,
                { type: "number" },
              ),
            )}
            {staffChild(
              specialSelect(
                "Interest payment cycle",
                "interestCycle",
                ["Monthly", "Every 3 Months", "Every 6 Months"],
                data.interestCycle || "Monthly",
              ),
            )}
            {staffChild(
              specialField(
                "Next interest payment date",
                "nextInterestDate",
                data.nextInterestDate,
                { type: "date" },
              ),
            )}
            {staffChild(
              specialField("Notes", "notes", data.notes, {
                type: "textarea",
                full: true,
              }),
            )}
          </div>
        </div>
        <div className="plot-form-actions">
          <button
            className="btn btn-outline"
            type="button"
            data-action="investor-reset"
          >
            Reset
          </button>
          <button className="btn btn-gold" type="submit">
            {staffChild(selected ? "Update Investor" : "Save Investor")}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Investor payment details</h3>
        <p>
          Interest can be scheduled monthly, every three months, or every six
          months.
        </p>
        <ul>
          <li>Keep the UTR number with every payment taken.</li>
          <li>Select personal or company account.</li>
          <li>Set the next interest due date for timely payment tracking.</li>
        </ul>
      </aside>
    </section>
  );
}

function InvestorTable() {
  const records = investorRecords(),
    rows = staffList(
      records.map((record, index) => {
        const data = investorData(record);
        return (
          <tr>
            <td className="muted">{staffChild(index + 1)}</td>
            <td>
              <strong>{asText(data.name)}</strong>
            </td>
            <td>
              {staffChild(formatMoney(moneyValue(data.investmentAmount)))}
            </td>
            <td>{staffChild(formatMoney(moneyValue(data.paymentAmount)))}</td>
            <td>
              {asText(showDate(data.paymentDate) || "—")} {asText(data.paymentTime || "")}
            </td>
            <td>{asText(data.utrNumber || "—")}</td>
            <td>{asText(data.accountType || "—")}</td>
            <td>{asText(data.interestCycle || "—")}</td>
            <td>{asText(showDate(data.nextInterestDate) || "—")}</td>
            <td>
              <button
                className="btn btn-soft btn-small"
                data-action="investor-edit"
                data-id={asText(record.id)}
              >
                Edit
              </button>
            </td>
          </tr>
        );
      }),
    );
  const heading =
    state.investorView === "interest-schedule"
      ? "Interest Schedule"
      : state.investorView === "payment-history"
        ? "Payment History"
        : "Payment Taken";
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{staffChild(heading)}</h2>
          <div className="hint">
            Investor payment, UTR, account, and interest-cycle tracking.
          </div>
        </div>
        <button
          className="btn btn-gold btn-small"
          data-action="investor-view"
          data-view="investor-profile"
        >
          Add Investor
        </button>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Investor</th>
                <th>Total Investment</th>
                <th>Payment Taken</th>
                <th>{"Date / Time"}</th>
                <th>UTR No.</th>
                <th>Account</th>
                <th>Interest Cycle</th>
                <th>Next Interest Due</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="10" className="empty">
                      No investor records found.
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

function InvestorManagement() {
  const content =
    state.investorView === "investor-profile" ? (
      <InvestorForm />
    ) : (
      <InvestorTable />
    );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">INVESTOR MANAGEMENT</div>
          <h1>Investor Management</h1>
          <p className="hint">
            Track payments taken, UTR numbers, account source, and timely
            interest payments.
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-outline"
            data-action="investor-view"
            data-view="payment-history"
          >
            Payment History
          </button>
          <button
            className="btn btn-gold"
            data-action="investor-view"
            data-view="investor-profile"
          >
            Add Investor
          </button>
        </div>
      </section>
      {staffChild(investorTabs())}
      {staffChild(content)}
    </StaffLayout>
  );
}

export { InvestorManagement, investorPrefix };
