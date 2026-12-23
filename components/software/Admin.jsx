import { asText, staffChild, staffList, staffText } from "./viewProps.jsx";

import { AdminCenter } from "./AdminCenter.jsx";
import { StaffLayout } from "./Layout.jsx";

const reportSections = [
  [
    "Business Report",
    [
      "At A Glance",
      "Find Business",
      "Project Wise Summary",
      "Project / Block Income & Partner Work",
      "Timeline Business",
      "CR/DR Report",
    ],
  ],
  [
    "Sales Report",
    [
      "Sales Report",
      "Plot Sale Summary",
      "Graphical Presentation",
      "Monthly Sales Presentation",
    ],
  ],
  [
    "Registry & Possession Report",
    [
      "Registry Done / Left",
      "Registry Due List",
      "Possession Due / Left",
      "Possession Due List",
      "Time Link Registry Status",
    ],
  ],
  [
    "Log Management",
    [
      "Promoter Update Log",
      "Complete Delete Log",
      "Cheque Manipulation Log",
      "Ownership Transfer Log",
      "Log Basic Amount",
      "Log Generate/Add/Discount Activity",
      "Location Log",
      "Transfer Plot Log",
      "Plot Interchange Log",
      "Plot Mapping Log",
      "Reward Transfer Log",
      "Payment Transfer Log",
    ],
  ],
  [
    "Daybook Report",
    [
      "Expense Report Monthly",
      "Expense Activity Wise",
      "Expense Activity With Timeline",
      "Expense Activity Ledger",
    ],
  ],
  [
    "Farmer Report",
    [
      "Area Summary",
      "Farmer Payment",
      "Kisan Ledger",
      "Land History",
      "Purchase / Sale Report",
    ],
  ],
  [
    "Pendency",
    [
      "Cheque Clearance Report",
      "Pending Payment Projectwise",
      "Partner Wise Pendency",
      "Due Allotment",
    ],
  ],
  [
    "Promoter Report",
    [
      "Promoter Payment",
      "Promoter Performance",
      "Promoter Business",
      "Project Wise Payout",
      "Upcoming Bonanza",
      "Payout History",
      "Plot Manipulation Report & Recent Activity",
    ],
  ],
  [
    "Plot Manipulation Report & Recent Activity",
    [
      "Cancellation Report",
      "Plot Transfer Report",
      "Plot Interchange Report",
      "Recently Add Booking",
      "Payments Cancel Plot",
      "Cancel Plot Credit Payment",
      "Area Statement & TDS Report",
    ],
  ],
  [
    "Employee Report",
    [
      "Monthly Attendance",
      "Employee Attendance",
      "Employee Performance",
      "Tele Calling Report",
      "Calling Details / Charts",
      "Media Performance",
      "Performance Report Monthly",
    ],
  ],
  [
    "Investor Report",
    [
      "Investor Information",
      "Investor Statistics",
      "Circulation Report",
      "Information Report",
    ],
  ],
  [
    "Khasra Administrator",
    [
      "Khasra Master",
      "Add Area in Project",
      "Khasra Transaction",
      "Khasra Manipulation",
    ],
  ],
];

function toolDirectory(sections, action, selected) {
  return (
    <section className="plot-map">
      {staffChild(
        staffList(
          sections.map(([heading, tools]) => (
            <article className="panel">
              <div className="panel-head">
                <div>
                  <h2>{asText(heading)}</h2>
                  <div className="hint">Select an action below.</div>
                </div>
              </div>
              <div className="panel-body">
                <div className="plot-action-grid">
                  {staffChild(
                    staffList(
                      tools.map((tool) => (
                        <button
                          className={
                            "plot-action " +
                            staffText(selected === tool ? "active" : "")
                          }
                          data-action={staffText(action)}
                          data-tool={asText(tool)}
                        >
                          <strong>{asText(tool)}</strong>
                          <span>
                            Run report
                          </span>
                        </button>
                      )),
                    ),
                  )}
                </div>
              </div>
            </article>
          )),
        ),
      )}
    </section>
  );
}

function AdminPanel() {
  return (
    <StaffLayout>
      <AdminCenter />
    </StaffLayout>
  );
}

export { toolDirectory, reportSections, AdminPanel };
