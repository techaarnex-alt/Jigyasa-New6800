// Buyers > Cancellation: cancel a booking and follow its refund or collection EMIs.
import { useState } from "react";
import { bookings } from "./LinkedData.jsx";
import { rupees } from "./emi.js";
import { Badge, BuyerPicker, Table, buyerKey, showDate } from "./BuyerLedger.jsx";
import { ApplicationForm, CancelForm, PlanForm, SettleForm, settlementOf } from "./Cancellation.jsx";
import { ProofButton } from "./UpiProof.jsx";

export function CancellationPage() {
  const [buyer, setBuyer] = useState("");
  const [open, setOpen] = useState(null); // { type: "cancel" | "plan" | "settle" | "application", id }

  const active = bookings().map((item) => ({ ...item, key: buyerKey(item) }));
  const cancelled = bookings({ cancelled: true }).map((item) => ({ ...item, key: buyerKey(item) }));
  const shown = buyer ? active.filter((item) => item.key === buyer) : active;
  const shownCancelled = buyer ? cancelled.filter((item) => item.key === buyer) : cancelled;
  const chosen = open && (open.type === "cancel" ? active : cancelled).find((item) => item.record.id === open.id);

  return (
    <div className="buyer-ledger">
      <BuyerPicker items={[...active, ...cancelled]} value={buyer} onChange={setBuyer} />
      {chosen && open.type === "cancel" && <CancelForm key={open.id} item={chosen} onClose={() => setOpen(null)} />}
      {chosen && open.type === "settle" && settlementOf(chosen.record.cancellation).left !== 0 && (
        <SettleForm key={open.id} item={chosen} onClose={() => setOpen(null)} />
      )}
      {chosen && open.type === "plan" && !chosen.record.cancellation.plan && <PlanForm key={open.id} item={chosen} onClose={() => setOpen(null)} />}
      {chosen && open.type === "application" && !chosen.record.cancellation.application && <ApplicationForm key={open.id} item={chosen} onClose={() => setOpen(null)} />}
      <Table
        title="Cancel a booking"
        note="Active bookings. Choose Cancel to start."
        columns={["Buyer", "Plot", "Booking date", "Plot value", "Received", "Action"]}
        rows={shown.map((item) => [
          item.name,
          item.where,
          showDate(item.date),
          item.total ? rupees(item.total) : "",
          rupees(item.received),
          <button type="button" className="btn btn-outline btn-small ledger-cancel" onClick={() => setOpen({ type: "cancel", id: item.record.id })}>Cancel</button>,
        ])}
        empty="No active bookings."
      />
      <Table
        title="Cancelled bookings"
        note={"Paid in monthly EMIs. Settled only when every EMI is paid." + (buyer ? "" : " Click a buyer’s name to see the EMI schedule.")}
        columns={["Buyer", "Plot", "Cancelled on", "Refund / collect", "Done", "Pending", "Next EMI", "Status", "Action"]}
        rows={shownCancelled.map((item) => {
          const cancellation = item.record.cancellation;
          const money = settlementOf(cancellation);
          return [
            <button type="button" className="ledger-name" title={cancellation.reason} onClick={() => setBuyer(item.key)}>{item.name}</button>,
            item.where,
            showDate(cancellation.date),
            <>
              {money.due > 0 ? `Refund ${rupees(money.due)}` : money.due < 0 ? `Collect ${rupees(-money.due)}` : rupees(0)}
              <div className="hint">{`Paid ${rupees(cancellation.paid)}, deduction ${rupees(cancellation.charge)}`}</div>
            </>,
            rupees(money.done),
            rupees(Math.abs(money.left)),
            money.next ? (
              <>
                {rupees(money.next.left)}
                <div className={money.next.state === "Overdue" ? "ledger-late" : "hint"}>{showDate(money.next.due)}</div>
              </>
            ) : "",
            <>
              <Badge text={money.status} />
              {money.rows.length > 0 && <div className="hint">{`${money.emisPaid} of ${money.rows.length} EMI paid`}</div>}
            </>,
            <div className="ledger-actions">
              {money.left !== 0 && (
                <button type="button" className="btn btn-gold btn-small" onClick={() => setOpen({ type: cancellation.plan ? "settle" : "plan", id: item.record.id })}>
                  {!cancellation.plan ? "Set EMI" : money.left > 0 ? "Pay EMI" : "Receive EMI"}
                </button>
              )}
              {cancellation.application ? (
                <ProofButton id={cancellation.application} label="Application" />
              ) : (
                <button type="button" className="btn btn-soft btn-small" onClick={() => setOpen({ type: "application", id: item.record.id })}>Add photo</button>
              )}
            </div>,
          ];
        })}
        empty="No cancelled bookings."
      />
      {buyer && shownCancelled.filter((item) => item.record.cancellation.plan).map((item) => {
        const { rows, due } = settlementOf(item.record.cancellation);
        return (
          <Table
            key={item.record.id}
            title={`${due > 0 ? "Refund" : "Collection"} EMI after cancellation: ${item.where}`}
            columns={["No.", "Due date", "EMI", "Paid", "Left", "Status"]}
            rows={rows.map((row) => [row.number, showDate(row.due), rupees(row.amount), rupees(row.paid), rupees(row.left), <Badge text={row.state} />])}
            empty="No instalments."
          />
        );
      })}
      {buyer && shownCancelled.some((item) => item.record.cancellation.settlements.length) && (
        <Table
          title="Refunds and receipts after cancellation"
          columns={["Plot", "Type", "Date", "Amount", "Mode", "Reference", "Entered by"]}
          rows={shownCancelled.flatMap((item) => item.record.cancellation.settlements.map((entry) => [
            item.where, entry.type === "refund" ? "Refund to buyer" : "Received from buyer", showDate(entry.date), rupees(entry.amount), entry.mode, entry.reference, entry.by,
          ]))}
          empty=""
        />
      )}
    </div>
  );
}
