import { state } from "./state.js";
import {
  asText,
  staffChild,
  staffList,
  staffText,
  staffAttributes,
} from "./viewProps.jsx";

import { specialField, specialSelect } from "./Daybook.jsx";
import { todayInputValue } from "./Registration.jsx";
import { moneyValue, formatMoney, shortDate } from "./Dashboard.jsx";
import { StaffLayout } from "./Layout.jsx";
import { isAdmin } from "./navigation.js";

const hrPrefix = "HR_EMPLOYEE:";

const hrViews = [
  ["hr-profile", "HR Profile"],
  ["add-employee", "Add Employee"],
  ["view-employee", "View Employee"],
  ["employee-ledger", "Employee Ledger"],
];

function hrData(record) {
  if (String(record?.notes || "").startsWith(hrPrefix)) {
    try {
      return JSON.parse(record.notes.slice(hrPrefix.length));
    } catch (_) {}
  }
  return {
    entity: "employee",
    name: record?.title || "",
    mobile: record?.contact || "",
    designation: record?.reference || "",
    salary: String(record?.amount || "").replace(/[^\d.]/g, ""),
  };
}

function hrRecords(entity = "employee") {
  return state.records.filter(
    (record) => record.module === "hr" && hrData(record).entity === entity,
  );
}

function hrTabs() {
  return (
    <nav className="plot-tabs" aria-label="HR management actions">
      {staffChild(
        staffList(
          hrViews.map(([view, label]) => (
            <button
              className={
                "plot-tab " + staffText(state.hrView === view ? "active" : "")
              }
              data-action="hr-view"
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

function EmployeeForm() {
  const selected = state.records.find(
      (record) => record.id === state.selectedId && record.module === "hr",
    ),
    data = hrData(selected);
  return (
    <section className="plot-form-layout">
      <form id="employeeForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <div className="plot-form-head">
          <div>
            <h2>
              {staffChild(selected ? "Edit Employee" : "Employee Details")}
            </h2>
            <p>
              Complete the employee profile, contact, joining, role, salary, and
              address details.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              specialField("Employee name", "name", data.name, {
                required: true,
              }),
            )}
            {staffChild(
              specialField("Mobile no.", "mobile", data.mobile, {
                type: "tel",
                required: true,
              }),
            )}
            {staffChild(
              specialField("Employee login ID", "loginId", data.loginId, {
                required: !selected,
                placeholder: "e.g. aman.kumar",
              }),
            )}
            {staffChild(
              specialField("Initial password", "initialPassword", "", {
                type: "password",
                required: !selected,
                placeholder: selected
                  ? "Leave blank to keep existing login"
                  : "At least 10 characters",
              }),
            )}
            {staffChild(
              specialField(
                "Emergency mobile no.",
                "emergencyMobile",
                data.emergencyMobile,
                { type: "tel" },
              ),
            )}
            {staffChild(
              specialField(
                "Relative emergency no.",
                "relativeEmergency",
                data.relativeEmergency,
                { type: "tel" },
              ),
            )}
            {staffChild(
              specialSelect(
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
              specialField("Relative name", "relativeName", data.relativeName),
            )}
            {staffChild(
              specialField("Email ID", "email", data.email, { type: "email" }),
            )}
            {staffChild(
              specialField("Date of birth", "dateOfBirth", data.dateOfBirth, {
                type: "date",
              }),
            )}
            {staffChild(
              specialField(
                "Date of joining",
                "dateOfJoining",
                data.dateOfJoining || todayInputValue(),
                { type: "date", required: true },
              ),
            )}
            {staffChild(
              specialSelect(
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
            {staffChild(specialField("District", "district", data.district))}
            {staffChild(
              specialField("Designation", "designation", data.designation, {
                required: true,
              }),
            )}
            {staffChild(
              specialField("Salary", "salary", data.salary, {
                type: "number",
                required: true,
              }),
            )}
            {staffChild(
              specialField("Address", "address", data.address, {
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
            data-action="hr-reset"
          >
            Reset
          </button>
          <button className="btn btn-gold" type="submit">
            {staffChild(selected ? "Update Employee" : "Add Employee")}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Employee record</h3>
        <p>
          Saved employees are available in View Employee and Employee Ledger.
        </p>
        <ul>
          <li>
            The login ID lets the employee mark only their own attendance.
          </li>
          <li>Initial passwords must be at least 10 characters.</li>
          <li>Attendance requires the employee’s current device location.</li>
        </ul>
      </aside>
    </section>
  );
}

function HrProfile() {
  const employees = hrRecords();
  const payroll = employees.reduce(
    (total, record) => total + moneyValue(hrData(record).salary),
    0,
  );
  return (
    <section className="plot-overview">
      <div className="plot-overview-copy">
        <div className="eyebrow">HUMAN RESOURCES</div>
        <h2>Employee records in one place.</h2>
        <p>
          Maintain complete employee details, find staff records quickly, and
          record salary or other employee payments in the ledger.
        </p>
        <div className="insight-grid">
          <article className="insight-card">
            <div className="insight-label">Employees</div>
            <div className="insight-value">{staffChild(employees.length)}</div>
            <div className="insight-note">Saved staff profiles</div>
          </article>
          <article className="insight-card">
            <div className="insight-label">Monthly salary</div>
            <div className="insight-value">
              {staffChild(formatMoney(payroll))}
            </div>
            <div className="insight-note">Current saved salaries</div>
          </article>
        </div>
      </div>
      <div className="plot-action-grid">
        <button
          className="plot-action"
          data-action="hr-view"
          data-view="add-employee"
        >
          <strong>Add Employee</strong>
          <span>Create an employee profile</span>
        </button>
        <button
          className="plot-action"
          data-action="hr-view"
          data-view="view-employee"
        >
          <strong>View Employee</strong>
          <span>Review employee details</span>
        </button>
        <button
          className="plot-action"
          data-action="hr-view"
          data-view="employee-ledger"
        >
          <strong>Employee Ledger</strong>
          <span>Record salary and payments</span>
        </button>
      </div>
    </section>
  );
}

function EmployeeDirectory() {
  const rows = staffList(
    hrRecords().map((record, index) => {
      const data = hrData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(data.name)}</strong>
          </td>
          <td>{asText(data.mobile || "—")}</td>
          <td>{asText(data.designation || "—")}</td>
          <td>{staffChild(formatMoney(moneyValue(data.salary)))}</td>
          <td>{asText(data.dateOfJoining || "—")}</td>
          <td>
            <button
              className="btn btn-soft btn-small"
              data-action="hr-edit"
              data-id={asText(record.id)}
            >
              Edit
            </button>
          </td>
        </tr>
      );
    }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>View Employee</h2>
          <div className="hint">All saved employee profiles.</div>
        </div>
        <button
          className="btn btn-gold btn-small"
          data-action="hr-view"
          data-view="add-employee"
        >
          Add Employee
        </button>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <table className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Employee Name</th>
                <th>Mobile No.</th>
                <th>Designation</th>
                <th>Salary</th>
                <th>Date of Joining</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="7" className="empty">
                      No employees found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function EmployeeLedger() {
  const employees = hrRecords().map(
      (record) => hrData(record).name || record.title,
    ),
    entries = hrRecords("ledger");
  const selected = entries.find(record => record.id === state.selectedId);
  const entry = selected ? hrData(selected) : {};
  if (entry.employee && !employees.includes(entry.employee)) employees.push(entry.employee);
  const rows = staffList(
    entries.map((record, index) => {
      const data = hrData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>{asText(data.employee)}</td>
          <td>{staffChild(formatMoney(moneyValue(data.amount)))}</td>
          <td>{asText(data.paymentType)}</td>
          <td>{asText(data.description || "—")}</td>
          <td>{asText(data.date)}</td>
          <td>
            <button type="button" className="btn btn-outline btn-small" data-action="edit-ledger-amount"
              data-form="employeeLedgerForm" data-id={asText(record.id)}>Edit amount</button>
          </td>
        </tr>
      );
    }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Employee Ledger</h2>
          <div className="hint">
            Salary, advance, and other employee payment entries.
          </div>
        </div>
      </div>
      <form id="employeeLedgerForm" className="panel-body">
        <input type="hidden" name="id" defaultValue={asText(selected?.id)} />
        <div className="plot-fields">
          {staffChild(
            specialSelect(
              "Employee",
              "employee",
              ["Select employee", ...employees],
              entry.employee || "Select employee",
            ),
          )}
          {staffChild(
            specialField("Amount", "amount", entry.amount || "", {
              type: "number",
              required: true,
            }),
          )}
          {staffChild(
            specialSelect(
              "Payment type",
              "paymentType",
              ["Salary", "Advance", "Reimbursement", "Other"],
              entry.paymentType || "Salary",
            ),
          )}
          {staffChild(
            specialField("Date", "date", entry.date || todayInputValue(), {
              type: "date",
              required: true,
            }),
          )}
          {staffChild(
            specialField("Description", "description", entry.description || "", {
              type: "textarea",
              full: true,
            }),
          )}
        </div>
        <div className="plot-form-actions">
          {selected && <button type="button" className="btn btn-outline" data-action="clear-ledger-edit">Cancel edit</button>}
          <button className="btn btn-gold" type="submit">
            {selected ? "Update ledger entry" : "Save Ledger Entry"}
          </button>
        </div>
      </form>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <table className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>Employee</th>
                <th>Amount</th>
                <th>Payment Type</th>
                <th>Description</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="7" className="empty">
                      No employee ledger entries found.
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function HrManagement() {
  const content =
    state.hrView === "hr-profile" ? (
      <HrProfile />
    ) : state.hrView === "add-employee" ? (
      <EmployeeForm />
    ) : state.hrView === "view-employee" ? (
      <EmployeeDirectory />
    ) : (
      <EmployeeLedger />
    );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">HUMAN RESOURCES</div>
          <h1>HR Management</h1>
          <p className="hint">
            Manage employee profiles, employee records, and the employee payment
            ledger.
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-outline"
            data-action="hr-view"
            data-view="view-employee"
          >
            View Employee
          </button>
          <button
            className="btn btn-gold"
            data-action="hr-view"
            data-view="add-employee"
          >
            Add Employee
          </button>
        </div>
      </section>
      {staffChild(hrTabs())}
      {staffChild(content)}
    </StaffLayout>
  );
}

function AttendanceManagement() {
  const ownRecords = state.records.filter(
    (record) =>
      record.module === "attendance" &&
      (isAdmin() || record.contact === state.user?.username),
  );
  const employees = hrRecords()
    .map((record) => hrData(record))
    .filter((employee) => employee.name);
  const rows = staffList(
    ownRecords
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map((record, index) => (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(record.title)}</strong>
          </td>
          <td>{asText(record.status)}</td>
          <td>{asText(record.reference || "Location not captured")}</td>
          <td>{staffChild(shortDate(record.updatedAt))}</td>
        </tr>
      )),
  );
  const employeeAction = !isAdmin() ? (
    <button className="btn btn-gold" data-action="attendance-locate">
      Mark Present from Current Location
    </button>
  ) : (
    ""
  );
  const adminEntry = isAdmin() ? (
    <section className="plot-form-layout">
      <form id="attendanceEntryForm" className="plot-form">
        <div className="plot-form-head">
          <div>
            <h2>Add attendance entry</h2>
            <p>
              Record an employee’s attendance for a date. Employee self-check-in
              continues to require their current device location.
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">
            {staffChild(
              specialSelect(
                "Employee",
                "employee",
                [
                  "Select employee",
                  ...employees.map((employee) => employee.name),
                ],
                "Select employee",
              ),
            )}
            {staffChild(
              specialField("Attendance date", "date", todayInputValue(), {
                type: "date",
                required: true,
              }),
            )}
            {staffChild(
              specialSelect(
                "Status",
                "status",
                ["Present", "Absent", "Leave", "Half day"],
                "Present",
              ),
            )}
            {staffChild(
              specialField("Remark", "notes", "", {
                type: "textarea",
                full: true,
                placeholder: "Optional reason or note",
              }),
            )}
          </div>
        </div>
        <div className="plot-form-actions">
          <button
            className="btn btn-gold"
            type="submit"
            {...staffAttributes(employees.length ? "" : "disabled")}
          >
            Save attendance entry
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Attendance entry</h3>
        <p>
          {staffChild(
            employees.length
              ? "Choose an employee and record the date and status."
              : "Add an employee in HR Management first, then return here to create entries.",
          )}
        </p>
      </aside>
    </section>
  ) : (
    ""
  );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">LOCATION-VERIFIED ATTENDANCE</div>
          <h1>Attendance Management</h1>
          <p className="hint">
            {staffChild(
              isAdmin()
                ? "Add and review employee attendance entries. Employee self-check-ins retain location verification."
                : "Your current device location is required before you can mark yourself present.",
            )}
          </p>
        </div>
        <div className="action-row">{staffChild(employeeAction)}</div>
      </section>
      {staffChild(adminEntry)}
      {staffChild(
        !isAdmin() ? (
          <section className="panel module-insight">
            <div className="panel-head">
              <div>
                <h2>Mark your attendance</h2>
                <div className="hint">
                  Allow location access when prompted. Your name and login ID
                  are set automatically; you cannot mark attendance for another
                  employee.
                </div>
              </div>
            </div>
            <div className="panel-body">
              <div className="action-row">
                <button
                  className="btn btn-gold"
                  data-action="attendance-locate"
                >
                  {"Capture location & mark present"}
                </button>
              </div>
            </div>
          </section>
        ) : (
          ""
        ),
      )}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>
              {staffChild(
                isAdmin() ? "Employee attendance" : "Your attendance history",
              )}
            </h2>
            <div className="hint">
              {staffChild(ownRecords.length)}
              {" record"}
              {staffChild(ownRecords.length === 1 ? "" : "s")}
              {" shown"}
            </div>
          </div>
        </div>
        <div className="panel-body">
          <div className="plot-table-wrap">
            <table className="plot-table">
              <thead>
                <tr>
                  <th>S. No.</th>
                  <th>Employee</th>
                  <th>Status</th>
                  <th>Captured Location</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {staffChild(
                  rows || (
                    <tr>
                      <td colSpan="5" className="empty">
                        No attendance records found.
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </StaffLayout>
  );
}

export { HrManagement, AttendanceManagement, hrPrefix, hrRecords, hrData };
