// Booking requests sent by partners. The administrator opens one as a filled Registration form.
import { useState } from "react";
import { showDateTime } from "./cellValue.jsx";
import { emiTenures, rupees } from "./emi.js";
import { isAdmin, navigateTo } from "./navigation.js";
import { renderApp } from "./screens.jsx";
import { api, showNotice } from "./session.js";
import { state } from "./state.js";

const amount = (paise) => (Number(paise) ? rupees(paise / 100) : "");
const isEmi = (request) => /emi|install/i.test(request.plan || "");
const place = (request) =>
  [request.project, request.block && `Block ${request.block}`, `Plot ${request.plotNumber}`].filter(Boolean).join(" / ");

// The Registration form's fields for a request. Price and PLC are left out: they come from the plot.
export function requestToBooking(request) {
  const months = String(request.emiDuration || "").match(/\d+/)?.[0] || "";
  return {
    name: request.name,
    guardianName: request.guardianName || "",
    mobile: request.mobile,
    email: request.email || "",
    address: (request.address || "").slice(0, 180),
    project: request.project,
    block: request.block || "",
    plotNumber: String(request.plotNumber),
    bookingAmount: request.bookingAmount ? String(request.bookingAmount / 100) : "",
    paymentPlan: isEmi(request) ? "Installments" : "Full Payment",
    emiMonths: isEmi(request) && emiTenures.includes(Number(months)) ? months : "",
    paymentMode: request.paymentMode || "Cash",
    remark: (request.notes || "").slice(0, 240),
  };
}

export function openBookingRequest(request) {
  navigateTo("registration", { request });
  window.scrollTo(0, 0);
}

const details = (request) => [
  ["Mobile", request.mobile],
  ["Father / spouse / guardian", request.guardianName],
  ["Email", request.email],
  ["Address", request.address],
  ["Plot price", amount(request.price)],
  ["Booking amount", amount(request.bookingAmount)],
  ["Payment type", [request.plan, isEmi(request) && request.emiDuration].filter(Boolean).join(", ")],
  ["Mode of payment", request.paymentMode],
  ["Discount asked", amount(request.discount)],
  ["Instructions", request.notes],
].filter(([, value]) => value);

function Request({ request }) {
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  async function reject(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/sales-commission", {
        method: "POST",
        body: JSON.stringify({ action: "portal-review", id: request.id, status: "Rejected", response: new FormData(event.currentTarget).get("response") }),
      });
      state.bookingRequests = state.bookingRequests.filter((item) => item.id !== request.id);
      renderApp();
      showNotice("Request rejected. The partner can see your reason.");
    } catch (error) {
      setBusy(false);
      showNotice(error.message, "error");
    }
  }
  return (
    <li className="booking-request">
      <div className="booking-request-head">
        <div>
          <h3>{request.name} <span>{place(request)}</span></h3>
          <p>Sent by {request.agentName} · {showDateTime(request.createdAt)}</p>
        </div>
        <div className="action-row">
          {!request.unavailable && (
            <button type="button" className="btn btn-gold btn-small" onClick={() => openBookingRequest(request)}>Fill registration form</button>
          )}
          <button type="button" className="btn btn-outline btn-small" onClick={() => setRejecting(!rejecting)}>Reject</button>
        </div>
      </div>
      {request.unavailable && <p className="login-error">{request.unavailable}</p>}
      <dl>{details(request).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {rejecting && (
        <form className="booking-request-reject" onSubmit={reject}>
          <label className="plot-field"><span>Reason for the partner</span><input name="response" required maxLength={300} autoFocus /></label>
          <button className="btn btn-danger btn-small" disabled={busy}>Reject request</button>
        </form>
      )}
    </li>
  );
}

export function BookingRequests() {
  const requests = isAdmin() ? state.bookingRequests : [];
  if (!requests.length) return null;
  return (
    <section className="panel booking-requests" aria-label="Booking requests from partners">
      <div className="panel-head">
        <div>
          <h2>Booking requests from partners ({requests.length})</h2>
          <div className="hint">Open a request to get the form below filled in. Check it, then submit to book the plot.</div>
        </div>
      </div>
      <ul className="panel-body">{requests.map((request) => <Request key={request.id} request={request} />)}</ul>
    </section>
  );
}

// Above the form while it holds a partner's request.
export function RequestInForm({ request }) {
  return (
    <div className="booking-request-note" role="note">
      <p>
        <strong>Filled from {request.agentName}&rsquo;s request.</strong> Check every detail before you submit.
        {request.discount > 0 && <> The partner asks for a discount of <strong>{amount(request.discount)}</strong>; it is not taken off. To allow it, lower the basic price.</>}
      </p>
    </div>
  );
}

// On the dashboard, so that a new request is not missed.
export function BookingRequestStrip() {
  const count = isAdmin() ? state.bookingRequests.length : 0;
  if (!count) return null;
  return (
    <button type="button" className="booking-request-strip" onClick={() => { navigateTo("registration"); window.scrollTo(0, 0); }}>
      <strong>{count} booking {count === 1 ? "request" : "requests"} from partners</strong>
      <span>{state.bookingRequests.slice(0, 3).map((request) => `${request.name}, ${place(request)}`).join(" · ")}</span>
      <b>Open ›</b>
    </button>
  );
}
