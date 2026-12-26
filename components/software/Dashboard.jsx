import { asText, staffText, staffChild, staffList } from "./viewProps.jsx";
import { esc } from "./session.js";
import { buyerDetailsPrefix, state } from "./state.js";
import {
  plotRecords,
  normalizePlotStatus,
  plotData,
  plotStatusBadge,
} from "./Plots.jsx";

function statusClass(status, kept) {
  const lower = String(status).toLowerCase();
  if (kept) return "keep";
  if (lower === "booked") return "booked";
  if (
    lower.includes("due") ||
    lower.includes("pending") ||
    lower.includes("blocked") ||
    lower.includes("hold")
  )
    return "warn";
  if (
    lower.includes("draft") ||
    lower.includes("review") ||
    lower.includes("scheduled")
  )
    return "draft";
  return "";
}

function recordStatus(record) {
  const status = record.module === "buyers" ? "Buyer" : record.status;
  const label = record.kept ? "Kept" : status;
  return (
    <span className={"status " + staffText(statusClass(status, record.kept))}>
      {asText(label)}
    </span>
  );
}

function shortDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function statusMatches(record, terms) {
  const status = String(record.status || "").toLowerCase();
  return terms.some((term) => status.includes(term));
}

function recordsWithStatus(records, terms) {
  return records.filter((record) => statusMatches(record, terms));
}

function moneyValue(value) {
  const match = String(value || "")
    .replace(/,/g, "")
    .toLowerCase()
    .match(/(-?\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|l|k)?/);
  if (!match) return 0;
  const multiplier =
    {
      crore: 10000000,
      cr: 10000000,
      lakh: 100000,
      lac: 100000,
      l: 100000,
      k: 1000,
    }[match[2]] || 1;
  return Number(match[1]) * multiplier;
}

function buyerDetails(record) {
  const notes = String(record?.notes || "");
  if (!notes.startsWith(buyerDetailsPrefix))
    return { email: "", source: "", requirements: notes };
  try {
    const details = JSON.parse(notes.slice(buyerDetailsPrefix.length));
    return {
      email: details.email || "",
      source: details.source || "",
      requirements: details.requirements || "",
    };
  } catch {
    return { email: "", source: "", requirements: notes };
  }
}

function totalAmount(records) {
  return records.reduce(
    (total, record) => total + moneyValue(record.amount),
    0,
  );
}

function formatMoney(value) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function dailyDashboardQuote() {
  const quotes = [
    "Small, consistent actions turn big plans into completed work.",
    "Clarity in today’s work creates confidence in tomorrow’s results.",
    "A well-kept record is the first step toward a well-run business.",
    "Progress grows when every follow-up has a clear next step.",
    "Trust is built one accurate detail at a time.",
    "Finish the important work first; momentum will follow.",
    "Good systems make excellent service repeatable.",
  ];
  const today = new Date();
  const dayNumber = Math.floor(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000,
  );
  return quotes[dayNumber % quotes.length];
}

function insightCard(label, value, note = "") {
  return (
    <article className="insight-card">
      <div className="insight-label">{asText(label)}</div>
      <div className="insight-value">{asText(value)}</div>
      {staffChild(
        note ? <div className="insight-note">{asText(note)}</div> : "",
      )}
    </article>
  );
}

function insightPanel(title, hint, cards, rows = "") {
  return (
    <section className="panel module-insight">
      <div className="panel-head">
        <div>
          <h2>{asText(title)}</h2>
          <div className="hint">{asText(hint)}</div>
        </div>
      </div>
      <div className="panel-body">
        <div className="insight-grid">{staffChild(cards)}</div>
        {staffChild(
          rows ? (
            <div className="insight-list mt-[16px]!">{staffChild(rows)}</div>
          ) : (
            ""
          ),
        )}
      </div>
    </section>
  );
}

function moduleSummary(module) {
  const records = state.records.filter((record) => record.module === module.id);
  if (module.id === "project-status") {
    // Inventory is the source of truth: a booking in Registration updates the
    // linked Plot Management record, which is reflected here immediately.
    const inventory = plotRecords();
    const available = inventory.filter(
      (record) => normalizePlotStatus(plotData(record).status) === "Available",
    );
    const booked = inventory.filter(
      (record) => normalizePlotStatus(plotData(record).status) === "Booked",
    );
    const sold = inventory.filter(
      (record) => normalizePlotStatus(plotData(record).status) === "Sold",
    );
    const onHold = inventory.filter(
      (record) => normalizePlotStatus(plotData(record).status) === "Hold",
    );
    const rows = staffList(
      inventory
        .slice()
        .sort((a, b) =>
          String(plotData(a).number).localeCompare(
            String(plotData(b).number),
            undefined,
            { numeric: true },
          ),
        )
        .map((record) => {
          const plot = plotData(record),
            status = normalizePlotStatus(plot.status);
          return (
            <div className="insight-row">
              <span>
                <strong>
                  {asText(plot.project || "Project not selected")}
                  {" · Plot "}
                  {asText(plot.number || record.title)}
                </strong>
                <br />
                {asText(plot.block || "Block not selected")}
                {staffChild(
                  plot.buyerName ? ` · Buyer: ${esc(plot.buyerName)}` : "",
                )}
              </span>
              <span>{staffChild(plotStatusBadge(status))}</span>
            </div>
          );
        }),
    ) ||
      staffList(
        records.map((site) => (
          <div className="insight-row">
            <span>
              <strong>{asText(site.title || "Site name not added")}</strong>
              <br />
              {asText(site.contact || "Location not added")}
            </span>
            <span>
              {asText(site.reference || "No plot number")}
              {" · "}
              {asText(site.status)}
            </span>
          </div>
        )),
      ) || (
        <div className="empty">
          Add a plot record with its site and location to build the live site
          list.
        </div>
      );
    return insightPanel(
      "Live plot status",
      "Booked plots from Registration and Plot Management appear here automatically, together with buyer details.",
      [
        insightCard("Available", available.length, "Plots open for booking"),
        insightCard("Booked", booked.length, "Current bookings"),
        insightCard("Sold / registered", sold.length, "Registration complete"),
        insightCard("On hold", onHold.length, "Plots kept on hold"),
      ],
      rows,
    );
  }
  if (module.id === "registration") {
    const available = recordsWithStatus(records, ["available"]);
    const booked = recordsWithStatus(records, ["booked"]);
    const registered = recordsWithStatus(records, ["registered"]);
    const hold = recordsWithStatus(records, ["hold"]);
    return insightPanel(
      "Booking availability",
      "All booking records are listed below. Use the manual plot-rate field when adding or editing a booking.",
      [
        insightCard(
          "Available to book",
          available.length,
          "Open plot bookings",
        ),
        insightCard("Booked", booked.length, "Buyer bookings"),
        insightCard("Registered", registered.length, "Completed registrations"),
        insightCard("On hold", hold.length, "Booking on hold"),
      ],
    );
  }
  if (module.id === "promoter") {
    const binary = recordsWithStatus(records, ["binary"]);
    const manual = recordsWithStatus(records, ["manual"]);
    return insightPanel(
      "Promoter setup",
      "Use the status for the promoter’s binary-system or manual arrangement.",
      [
        insightCard(
          "Binary system",
          binary.length,
          "Promoters on binary setup",
        ),
        insightCard("Manual", manual.length, "Manual promoter setup"),
        insightCard(
          "Active",
          recordsWithStatus(records, ["active"]).length,
          "Working promoters",
        ),
        insightCard("All promoter records", records.length, "Saved records"),
      ],
    );
  }
  if (module.id === "daybook") {
    const cash = recordsWithStatus(records, ["cash"]);
    const cheque = recordsWithStatus(records, ["cheque"]);
    const upi = recordsWithStatus(records, ["upi"]);
    return insightPanel(
      "Payment total",
      "Daily payment entries are separated by cash, cheque, and UPI. Amounts are calculated from the saved entries.",
      [
        insightCard(
          "Cash",
          formatMoney(totalAmount(cash)),
          `${cash.length} entries`,
        ),
        insightCard(
          "Cheque",
          formatMoney(totalAmount(cheque)),
          `${cheque.length} entries`,
        ),
        insightCard(
          "UPI",
          formatMoney(totalAmount(upi)),
          `${upi.length} entries`,
        ),
        insightCard(
          "All saved payments",
          formatMoney(totalAmount(records)),
          `${records.length} entries`,
        ),
      ],
    );
  }
  if (module.id === "investor") {
    const invested = recordsWithStatus(records, ["invested"]);
    const received = recordsWithStatus(records, ["received"]);
    const paid = recordsWithStatus(records, ["paid"]);
    const byInvestor = new Map();
    records.forEach((record) => {
      const key = record.title || "Investor not named";
      byInvestor.set(
        key,
        (byInvestor.get(key) || 0) + moneyValue(record.amount),
      );
    });
    const rows = staffList(
      [...byInvestor.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([name, total]) => (
          <div className="insight-row">
            <strong>{asText(name)}</strong>
            <span>
              {staffChild(formatMoney(total))}
              {" total entered"}
            </span>
          </div>
        )),
    ) || (
      <div className="empty">
        Add investor entries to see each person’s running total here.
      </div>
    );
    return insightPanel(
      "Investor totals",
      "Record the investor name on every entry so received and paid amounts can be reviewed per person.",
      [
        insightCard(
          "Investment entries",
          invested.length,
          formatMoney(totalAmount(invested)),
        ),
        insightCard(
          "Payments received",
          received.length,
          formatMoney(totalAmount(received)),
        ),
        insightCard(
          "Payments paid",
          paid.length,
          formatMoney(totalAmount(paid)),
        ),
        insightCard(
          "All investor entries",
          records.length,
          "Administrator-managed",
        ),
      ],
      rows,
    );
  }
  if (module.id === "registry") {
    return insightPanel(
      "Registry and plot view",
      "Final registry documents stay visible in the record list. Track the plot number as booked or empty in the status.",
      [
        insightCard(
          "Final registry",
          records.filter((record) => record.status === "Registered").length,
          "Documents completed",
        ),
        insightCard(
          "Booked plots",
          plotRecords().filter((record) => normalizePlotStatus(plotData(record).status) === "Booked").length,
          "Plot numbers booked",
        ),
        insightCard(
          "Empty plots",
          plotRecords().filter((record) => normalizePlotStatus(plotData(record).status) === "Available").length,
          "Plot numbers open",
        ),
        insightCard("All registry files", records.length, "Saved documents"),
      ],
    );
  }
  if (module.id === "attendance") {
    return insightPanel(
      "Employee attendance",
      "Save one attendance entry per employee and date.",
      [
        insightCard(
          "Present",
          recordsWithStatus(records, ["present"]).length,
          "Marked present",
        ),
        insightCard(
          "Absent",
          recordsWithStatus(records, ["absent"]).length,
          "Marked absent",
        ),
        insightCard(
          "Leave",
          recordsWithStatus(records, ["leave"]).length,
          "On leave",
        ),
        insightCard(
          "Half day",
          recordsWithStatus(records, ["half"]).length,
          "Half-day entries",
        ),
      ],
    );
  }
  if (module.id === "follow-up") {
    const countFollowUpStatus = (status) =>
      records.filter(
        (record) => String(record.status || "").toLowerCase() === status,
      ).length;
    return insightPanel(
      "Contact interest",
      "Call pending contacts and update whether they are interested, not interested, or need a later follow-up.",
      [
        insightCard(
          "Call pending",
          countFollowUpStatus("call pending"),
          "Contacts to call",
        ),
        insightCard(
          "Interested",
          countFollowUpStatus("interested"),
          "Positive interest",
        ),
        insightCard(
          "Not interested",
          countFollowUpStatus("not interested"),
          "Closed follow-ups",
        ),
        insightCard(
          "Follow up later",
          countFollowUpStatus("follow up later"),
          "Scheduled again",
        ),
      ],
    );
  }
  if (module.id === "report") {
    const investorRecords = state.records.filter(
      (record) => record.module === "investor",
    );
    return insightPanel(
      "Reporting controls",
      "This administrator-only area keeps yearly financial, manual-rate, investor, and monthly-payment reporting in one place.",
      [
        insightCard(
          "Financial-year reports",
          recordsWithStatus(records, ["financial"]).length,
          "Classified by year",
        ),
        insightCard(
          "Manual rate reports",
          recordsWithStatus(records, ["manual"]).length,
          "Selected manually",
        ),
        insightCard(
          "Investor records",
          investorRecords.length,
          "Investor-managed data",
        ),
        insightCard(
          "Monthly investor payments",
          recordsWithStatus(records, ["monthly"]).length,
          "Payment / percentage reports",
        ),
      ],
    );
  }
  if (module.id === "accounts") {
    return insightPanel(
      "Accounts coverage",
      "All money work remains under administrator control.",
      [
        insightCard(
          "Project funding",
          recordsWithStatus(records, ["funding"]).length,
          "Funding entries",
        ),
        insightCard(
          "Registration forms",
          recordsWithStatus(records, ["registration"]).length,
          "Form entries",
        ),
        insightCard(
          "Promoter payments",
          recordsWithStatus(records, ["promoter"]).length,
          "Payment entries",
        ),
        insightCard(
          "Daybook entries",
          recordsWithStatus(records, ["daybook"]).length,
          "Daybook totals",
        ),
      ],
    );
  }
  if (module.id === "notes") {
    return insightPanel(
      "Protected cheque alerts",
      "Every note created here is locked against deletion so cheque alerts remain visible.",
      [
        insightCard("Protected notes", records.length, "Non-deletable"),
        insightCard(
          "Cheque alerts",
          recordsWithStatus(records, ["cheque"]).length,
          "Cheque-related notes",
        ),
        insightCard(
          "Due",
          recordsWithStatus(records, ["due"]).length,
          "Action required",
        ),
        insightCard(
          "Returned",
          recordsWithStatus(records, ["returned"]).length,
          "Review urgently",
        ),
      ],
    );
  }
  return "";
}

export {
  shortDate,
  recordStatus,
  formatMoney,
  moneyValue,
  insightCard,
  totalAmount,
  dailyDashboardQuote,
  buyerDetails,
  moduleSummary,
};
