import { useEffect, useState } from "react";
import { expenseRecords, expenseTotals, expenseCutout } from "./Reports.jsx";
import { modules, state } from "./state.js";
import { StaffLayout } from "./Layout.jsx";
import { asText, staffChild, staffList, staffText } from "./viewProps.jsx";
import { formatMoney, dailyDashboardQuote } from "./Dashboard.jsx";

import { isAccount, isPartner, isAdmin } from "./navigation.js";
import { PartnerDashboard } from "./PartnerPortal.jsx";
import { salesModulePrefix } from "./SalesCommissionViews.jsx";

// Follows the computer's clock, and changes by itself if the dashboard stays open.
const greetingFor = (hour) => (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

function Greeting() {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 60000);
    return () => clearInterval(timer);
  }, []);
  return greetingFor(hour);
}

function AccountDashboard() {
  const records = expenseRecords(),
    totals = expenseTotals(records);
  const accountOptions = [
    "registration",
    "daybook",
    "registry",
    "plot-management",
    "land-management",
    "franchise-partner-accounts",
  ]
    .map((id) => modules.find((module) => module.id === id))
    .filter(Boolean);
  return (
    <StaffLayout>
      <section className="dashboard-view dashboard-summary">
        <section className="page-head">
          <div>
            <div className="eyebrow">ACCOUNT WORKSPACE</div>
            <h1>Accounts overview</h1>
            <p className="hint">
              Manage expenses, reports, registrations, daybook entries, registry
              files, plots, and land records.
            </p>
          </div>
          <div className="action-row">
            <button
              className="btn btn-outline"
              data-action="switch"
              data-module="report"
            >
              Open Reports
            </button>
            <button
              className="btn btn-gold"
              data-action="switch"
              data-module="expenses"
            >
              Add Expense
            </button>
          </div>
        </section>
        <section className="dashboard-grid">
          <article className="metric">
            <div className="metric-label">Project expenses</div>
            <div className="metric-number">
              {staffChild(formatMoney(totals.project))}
            </div>
            <div className="metric-note">Direct project costs</div>
          </article>
          <article className="metric">
            <div className="metric-label">Other expenses</div>
            <div className="metric-number">
              {staffChild(formatMoney(totals.other))}
            </div>
            <div className="metric-note">Travel, hotel, office, and other</div>
          </article>
          <article className="metric">
            <div className="metric-label">Total expenses</div>
            <div className="metric-number">
              {staffChild(formatMoney(totals.total))}
            </div>
            <div className="metric-note">All saved records</div>
          </article>
          <article className="metric">
            <div className="metric-label">Expense entries</div>
            <div className="metric-number">{staffChild(records.length)}</div>
            <div className="metric-note">Saved expense records</div>
          </article>
        </section>
        <section className="panel mt-[20px]!">
          <div className="panel-head">
            <div>
              <h2>Accounts operations</h2>
              <div className="hint">Open a connected operational area.</div>
            </div>
          </div>
          <div className="panel-body">
            <div className="dashboard-section-grid">
              {staffChild(
                staffList(
                  accountOptions.map((module) => (
                    <button
                      className="dashboard-section"
                      data-action="switch"
                      data-module={staffText(module.id)}
                    >
                      <span>{asText(module.label)}</span>
                      <b>
                        {staffChild(
                          state.records.filter(
                            (record) => record.module === module.id,
                          ).length,
                        )}
                      </b>
                    </button>
                  )),
                ),
              )}
            </div>
          </div>
        </section>
        {staffChild(expenseCutout(totals))}
      </section>
    </StaffLayout>
  );
}

function Dashboard() {
  if (isAccount()) return <AccountDashboard />;
  if (isPartner()) return <PartnerDashboard />;
  const total = state.records.length;
  const kept = state.records.filter((record) => record.kept).length;
  const followups = state.records.filter(
    (record) =>
      record.module === "follow-up" && !/completed/i.test(record.status),
  ).length;
  const activeBuyers = state.records.filter(
    (record) =>
      ["buyers", "customer-management"].includes(record.module) &&
      !/closed|inactive/i.test(record.status),
  ).length;
  const quote = dailyDashboardQuote();
  return (
    <StaffLayout>
      <section className="dashboard-view dashboard-summary">
        <section className="page-head dashboard-operations-head">
          <div>
            <div className="eyebrow">OPERATIONS OVERVIEW</div>
            <h1>
              <Greeting />
              {", "}
              {asText(
                isAdmin()
                  ? "Jigyasa"
                  : (state.user?.name || "Staff").split(" ")[0],
              )}
              .
            </h1>
            <p className="hint">
              Open a module from the sidebar to add, edit, keep, or review your
              working records.
            </p>
          </div>
          <div className="action-row dashboard-operations-actions">
            <button
              className="btn btn-outline"
              data-action="switch"
              data-module="follow-up"
            >
              Open Follow Up
            </button>
            <button
              className="btn btn-gold"
              data-action="switch"
              data-module="buyers"
            >
              Open Buyers
            </button>
            {staffChild(
              isAdmin() ? (
                <button
                  className="btn btn-soft"
                  data-action="switch"
                  data-module={staffText(salesModulePrefix) + "overview"}
                >
                  {"Partner Management"}
                </button>
              ) : (
                ""
              ),
            )}
          </div>
        </section>
        <section className="dashboard-grid">
          <article className="metric">
            <div className="metric-label">All records</div>
            <div className="metric-number">{staffChild(total)}</div>
            <div className="metric-note">Across all modules</div>
          </article>
          <article className="metric">
            <div className="metric-label">Follow-ups due</div>
            <div className="metric-number">{staffChild(followups)}</div>
            <div className="metric-note">Open buyer actions</div>
          </article>
          <article className="metric">
            <div className="metric-label">Active buyers</div>
            <div className="metric-number">{staffChild(activeBuyers)}</div>
            <div className="metric-note">Current buyer files</div>
          </article>
          <article className="metric">
            <div className="metric-label">Kept records</div>
            <div className="metric-number">{staffChild(kept)}</div>
            <div className="metric-note">Marked for attention</div>
          </article>
        </section>
        <section className="dashboard-quote">
          <div className="dashboard-quote-content">
            <div className="eyebrow">TODAY’S FOCUS</div>
            <blockquote>{asText(quote)}</blockquote>
            <p>Make today’s work count.</p>
          </div>
        </section>
      </section>
    </StaffLayout>
  );
}

export { Dashboard };
