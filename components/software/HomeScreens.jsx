import { BookingRequestStrip } from "./BookingRequests.jsx";
import { bookings } from "./LinkedData.jsx";
import { buyerKey } from "./BuyerLedger.jsx";
import { NumberCard } from "./NumberCard.jsx";
import { useEffect, useState } from "react";
import { expenseData, expenseItem, expenseRecords, expenseTotals, expenseCutout } from "./Reports.jsx";
import { modules, state } from "./state.js";
import { StaffLayout } from "./Layout.jsx";
import { asText, staffChild, staffList, staffText } from "./viewProps.jsx";
import { formatMoney, dailyDashboardQuote } from "./Dashboard.jsx";

import { isAccount, isPartner, isAdmin, canUseModule, navigateTo } from "./navigation.js";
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

const dueFollowUps = (records) =>
  records.filter((record) => record.module === "follow-up" && !/completed|not interested|closed/i.test(record.status));

// Everyone with a running booking, once each, and active Buyer Management profiles without one.
function activeBuyers() {
  const byBuyer = new Map();
  for (const item of bookings()) byBuyer.set(buyerKey(item), [...(byBuyer.get(buyerKey(item)) || []), item]);
  const page = canUseModule(modules.find((module) => module.id === "customer-ledger")) ? "customer-ledger" : "registration";
  const booked = [...byBuyer.entries()].map(([key, items]) => ({
    key,
    title: items[0].name,
    info: [items[0].mobile, ...items.map((item) => item.where)],
    status: `${items.length} booking${items.length === 1 ? "" : "s"}`,
    open: () => navigateTo(page, { selectedId: items[0].record.id }),
  }));
  const phone = (value) => String(value || "").replace(/\D/g, "").slice(-10);
  const known = new Set(bookings().map((item) => phone(item.mobile)).filter(Boolean));
  const profiles = state.records.filter(
    (record) =>
      ["buyers", "customer-management"].includes(record.module) &&
      !/closed|inactive/i.test(record.status) &&
      !known.has(phone(record.contact)),
  );
  return [...booked, ...profiles];
}

function AccountDashboard() {
  const records = expenseRecords(),
    totals = expenseTotals(records),
    projectExpenses = records.filter((record) => expenseData(record).category === "Project expense");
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
              Manage expenses, registrations, daybook entries, registry
              files, plots, and land records.
            </p>
          </div>
          <div className="action-row">
            <button
              className="btn btn-outline"
              data-action="switch"
              data-module="account-summary"
            >
              Accounts Summary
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
          {[
            ["Project expenses", formatMoney(totals.project), "Direct project costs", projectExpenses],
            ["Other expenses", formatMoney(totals.other), "Travel, hotel, office, and other", records.filter((record) => !projectExpenses.includes(record))],
            ["Total expenses", formatMoney(totals.total), "All saved records", records],
            ["Expense entries", records.length, "Saved expense records", records],
          ].map(([label, value, note, items]) => (
            <NumberCard key={label} label={label} value={value} note={note} items={items.map(expenseItem)} />
          ))}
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
  const all = [...state.records].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const quote = dailyDashboardQuote();
  return (
    <StaffLayout>
      <BookingRequestStrip />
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
          {[
            ["All records", all, "Across all modules", "No records have been saved yet."],
            ["Follow-ups due", dueFollowUps(all), "Open buyer actions", "No follow-up is due. New ones are added in Follow Up."],
            ["Active buyers", activeBuyers(), "Current buyer files", "No active buyers yet. A booking saved in Registration appears here."],
            ["Kept records", all.filter((record) => record.kept), "Marked for attention", "Nothing is marked. Use the Keep button on a record to see it here."],
          ].map(([label, items, note, empty]) => (
            <NumberCard key={label} label={label} value={items.length} note={note} items={items} empty={empty} />
          ))}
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

export { Dashboard, activeBuyers, dueFollowUps };
