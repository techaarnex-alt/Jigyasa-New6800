import { BookingRequests, RequestInForm, requestToBooking } from "./BookingRequests.jsx";
import { PagedList } from "./Paged.jsx";
import { BookingPrice, withPlc } from "./BookingPrice.jsx";
import { showDate } from "./cellValue.jsx";
import { RegistrationAssociate } from "./RegistrationAssociate.jsx";
import { RegistrationPicker } from "./registrationControls.jsx";
import { EmiPlan } from "./EmiPlan.jsx";
import { PaymentProof, ProofButton } from "./UpiProof.jsx";
import { ReceiptButton } from "./Receipts.jsx";
import { printStatement } from "./statement.js";
import { state } from "./state.js";
import { esc } from "./session.js";
import {
  asText,
  staffText,
  staffChild,
  staffAttributes,
  staffList,
  StaffSelect,
} from "./viewProps.jsx";
import {
  plotProjects,
  plotData,
  plotBlocks,
  plotBlockOptions,
  plotRecords,
  normalizePlotStatus,
  plotTip,
  plotArea,
} from "./Plots.jsx";
import { plotSides } from "./PlotCards.jsx";
import { registrationPaymentDetails } from "./documents.js";
import { shortDate, recordStatus } from "./Dashboard.jsx";
import { StaffLayout } from "./Layout.jsx";

const registrationPrefix = "REGISTRATION_FORM:";

function todayInputValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function nextRegistrationNumber() {
  const count =
    state.records.filter((record) => record.module === "registration").length +
    1;
  return `JIP-${String(count).padStart(4, "0")}`;
}

function registrationData(record) {
  const empty = {
    formNumber: record?.id || nextRegistrationNumber(),
    bookingDate: todayInputValue(),
    gender: "Male",
    paymentPlan: "Full Payment",
    paymentMode: "Cash",
    block: "",
    discountCharges: [],
  };
  if (!record) return empty;
  if (String(record.notes || "").startsWith(registrationPrefix)) {
    try {
      const saved = {
        ...empty,
        ...JSON.parse(record.notes.slice(registrationPrefix.length)),
      };
      // Bookings saved under the old option name.
      if (saved.paymentPlan === "OTP / Custom Payments")
        saved.paymentPlan = "Full Payment";
      return saved;
    } catch (_) {}
  }
  return {
    ...empty,
    name: record.title || "",
    mobile: record.contact || "",
    project: record.reference || "",
    basicPrice: record.amount || "",
  };
}

function registrationTextField(label, name, data, options = {}) {
  const type = options.type || "text";
  const full = options.full ? " full" : "";
  const required = options.required ? " required" : "";
  const placeholder = options.placeholder
    ? ` placeholder="${esc(options.placeholder)}"`
    : "";
  const maxlength = options.maxlength
    ? ` maxlength="${options.maxlength}"`
    : "";
  const value = esc(data[name] || "");
  const id = `registration-${name}`;
  if (type === "textarea")
    return (
      <label
        className={"registration-field" + staffText(full)}
        htmlFor={staffText(id)}
      >
        <span>{asText(label)}</span>
        <textarea
          id={staffText(id)}
          name={asText(name)}
          {...staffAttributes(required)}
          {...staffAttributes(placeholder)}
          {...staffAttributes(maxlength)}
          defaultValue={staffText(value)}
        />
      </label>
    );
  return (
    <label
      className={"registration-field" + staffText(full)}
      htmlFor={staffText(id)}
    >
      <span>{asText(label)}</span>
      <input
        id={staffText(id)}
        name={asText(name)}
        type={asText(type)}
        step={type === "number" ? "0.01" : undefined}
        defaultValue={staffText(value)}
        {...staffAttributes(required)}
        {...staffAttributes(placeholder)}
        {...staffAttributes(maxlength)}
      />
    </label>
  );
}

function registrationSelectField(label, name, values, selected, options = {}) {
  const full = options.full ? " full" : "";
  const id = `registration-${name}`;
  const choices = staffList(
    values.map((value) => (
      <option
        value={asText(value)}
        {...staffAttributes(selected === value ? "selected" : "")}
      >
        {asText(value)}
      </option>
    )),
  );
  return (
    <label
      className={"registration-field" + staffText(full)}
      htmlFor={staffText(id)}
    >
      <span>{asText(label)}</span>
      <StaffSelect
        id={id}
        name={name}
        required={options.required}
        {...options.attributes}
      >
        {staffChild(
          options.placeholder ? (
            <option
              value=""
              {...staffAttributes(selected ? "" : "selected")}
              disabled
            >
              {asText(options.placeholder)}
            </option>
          ) : (
            ""
          ),
        )}
        {staffChild(choices)}
      </StaffSelect>
    </label>
  );
}

function registrationChoice(label, name, values, selected, options = {}) {
  const full = options.full ? " full" : "";
  return (
    <div className={"registration-field" + staffText(full)}>
      <span>{asText(label)}</span>
      <div className="registration-choice">
        {staffChild(
          staffList(
            values.map((value) => (
              <label>
                <input
                  type="radio"
                  name={asText(name)}
                  defaultValue={asText(value)}
                  {...staffAttributes(selected === value ? "checked" : "")}
                />
                {asText(value)}
              </label>
            )),
          ),
        )}
      </div>
    </div>
  );
}

function registrationProjectNames() {
  return [
    ...new Set(
      plotProjects()
        .map((record) => plotData(record).name || record.title)
        .filter(Boolean),
    ),
  ];
}

function registrationInventory(project, block) {
  return plotRecords().filter((record) => {
    const item = plotData(record);
    return item.project === project && (item.block || "") === (block || "");
  });
}

function registrationBlockOptions(project, selected) {
  const blocks = project ? plotBlocks(project) : [];
  const allowNoBlock = !blocks.length || registrationInventory(project, "").length > 0;
  const first = blocks[0];
  const defaultBlock = first && !allowNoBlock ? plotData(first).name || first.title : "";
  return plotBlockOptions(project, selected ?? defaultBlock, allowNoBlock);
}

const plotSize = (plot) =>
  [plotSides(plot), plotArea(plot) && plotArea(plot).toLocaleString("en-IN") + " sq ft"].filter(Boolean).join(" · ");

function registrationPlotPicker(data) {
  const plots = registrationInventory(data.project, data.block);
  if (!data.project)
    return (
      <div className="registration-plot-status">
        <strong>Plot availability</strong>
        <p className="registration-inventory-note">
          Select a project to load its plots.
        </p>
      </div>
    );
  if (!data.block && !plots.length && plotBlocks(data.project).length)
    return (
      <div className="registration-plot-status">
        <strong>Plot availability</strong>
        <p className="registration-inventory-note">
          Select a block to view its connected plots.
        </p>
      </div>
    );
  if (!plots.length)
    return (
      <div className="registration-plot-status">
        <strong>Plot availability</strong>
        <p className="registration-inventory-note">
          {data.block ? "No plots have been added to this block yet." : "No plots have been added to this project yet."}
        </p>
      </div>
    );
  const chosen = plots.map(plotData).find((item) => String(item.number) === String(data.plotNumber));
  return (
    <div className="registration-plot-status">
      <strong>
        Plot availability · green = available to book · red = unavailable ·
        amber = on hold
      </strong>
      <p className={"registration-plot-chosen" + (chosen ? " is-chosen" : "")} role="status">
        {chosen ? (
          <>
            <b>✓ Plot {chosen.number} selected</b>
            {plotSize(chosen) && <span>{plotSize(chosen)}</span>}
          </>
        ) : (
          "No plot selected yet. Click a green plot to select it."
        )}
      </p>
      <div className="registration-plot-grid">
        {staffChild(
          staffList(
            plots
              .sort((a, b) =>
                String(plotData(a).number).localeCompare(
                  String(plotData(b).number),
                  undefined,
                  { numeric: true },
                ),
              )
              .map((record) => {
                const item = plotData(record),
                  status = normalizePlotStatus(item.status),
                  available = status === "Available",
                  selected = String(item.number) === String(data.plotNumber);
                return (
                  <button
                    type="button"
                    className={
                      "registration-plot " +
                      staffText(status.toLowerCase()) +
                      staffText(selected ? " selected" : "")
                    }
                    data-registration-plot={asText(item.number)}
                    {...staffAttributes(available ? "" : "disabled")}
                    data-plot-tip={plotTip(item)}
                    aria-label={plotTip(item)}
                    aria-pressed={selected}
                  >
                    {asText(item.number)}
                    {staffChild(status === "Hold" ? " · On hold" : "")}
                  </button>
                );
              }),
          ),
        )}
      </div>
    </div>
  );
}

function Registration() {
  const selected = state.records.find(
    (record) =>
      record.id === state.selectedId && record.module === "registration",
  );
  const request = selected ? null : state.bookingRequest;
  const data = withPlc({ ...registrationData(selected), ...(request ? requestToBooking(request) : {}) });
  const charges = Array.isArray(data.discountCharges)
    ? data.discountCharges
    : [];
  const records = state.records
    .filter((record) => record.module === "registration")
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const history = records.length ? (
    staffList(
      records.map((record) => {
        const item = registrationData(record);
        const project =
          item.project || record.reference || "Project not selected";
        const plot =
          [item.block, item.plotNumber].filter(Boolean).join(" · ") ||
          "Plot not added";
        const payment = registrationPaymentDetails(record, item);
        const nocState = payment.fullyPaid
          ? ""
          : ' disabled title="Mark the linked plot as Fully paid before issuing a NOC"';
        return (
          <article className="record-row">
            <div>
              <div className="record-title">
                {asText(item.name || record.title || "Registration booking")}
              </div>
              <div className="record-info">
                {asText(project)}
                {" · "}
                {asText(plot)}
              </div>
              <div className="record-info">
                {staffChild(item.customerId ? `${item.customerId} · ` : "")}
                {"Form "}
                {asText(item.formNumber || record.id)}
                {" · "}
                {asText(item.mobile || record.contact || "No mobile number")}
                {" · "}
                {asText(showDate(item.bookingDate) || shortDate(record.updatedAt))}
              </div>
            </div>
            <div className="record-actions">
              {staffChild(recordStatus(record))}
              {staffChild(
                item.paymentMode === "UPI" && item.upiProof ? (
                  <ProofButton id={item.upiProof} label="UPI proof" />
                ) : item.paymentMode === "Cheque" && item.chequeProof ? (
                  <ProofButton id={item.chequeProof} label="Cheque photo" />
                ) : item.paymentMode === "RTGS / NEFT" && item.bankProof ? (
                  <ProofButton id={item.bankProof} label="Transfer receipt" />
                ) : (
                  ""
                ),
              )}
              <button
                className="btn btn-outline btn-small"
                data-action="allotment-letter"
                data-id={asText(record.id)}
              >
                Allotment
              </button>
              <ReceiptButton record={record} />
              <button type="button" className="btn btn-soft btn-small" onClick={() => printStatement([record])}>
                Statement
              </button>
              <button
                className="btn btn-soft btn-small"
                data-action="payment-noc"
                data-id={asText(record.id)}
                {...staffAttributes(nocState)}
              >
                NOC
              </button>
              <button
                className="btn btn-soft btn-small"
                data-action="edit-registration"
                data-id={asText(record.id)}
              >
                Edit
              </button>
              {!record.cancellation && (
                <button
                  className="btn btn-outline btn-small"
                  data-action="edit-registration-amount"
                  data-id={asText(record.id)}
                >
                  Edit amount
                </button>
              )}
            </div>
          </article>
        );
      }),
    )
  ) : (
    <div className="empty">
      No registrations have been saved yet. Complete the booking form above to
      add the first one.
    </div>
  );
  const projects = registrationProjectNames();
  const projectField = registrationSelectField(
    "* Project name",
    "project",
    projects,
    data.project || "",
    {
      full: true,
      required: true,
      placeholder: projects.length
        ? "Select project"
        : "No Plot Management projects available",
      attributes: { "data-registration-project": "" },
    },
  );
  return (
    <StaffLayout>
      <main className="registration-page">
        <section className="registration-banner">
          <div>
            <div className="eyebrow">{"REGISTRATION & BOOKING"}</div>
            <h1>
              {staffChild(
                selected
                  ? "Edit registration booking"
                  : "New registration booking",
              )}
            </h1>
            <p>
              Choose a project and a green plot to make a booking. Select a block
              if the plot belongs to one.
            </p>
          </div>
          <div className="registration-date">
            BOOKING DATE
            <span>{asText(showDate(data.bookingDate || todayInputValue()))}</span>
          </div>
        </section>
        {!request && <BookingRequests />}
        <form id="registrationBookingForm" className="registration-form">
          <input
            type="hidden"
            name="id"
            defaultValue={asText(selected?.id || "")}
          />
          <input type="hidden" name="module" defaultValue="registration" />
          {request && <input type="hidden" name="bookingRequestId" defaultValue={request.id} />}
          <div className="registration-form-head">
            <div>
              <h2>Booking information form</h2>
              <p>Fields marked with * are required to save a booking.</p>
            </div>
            <div className="record-id">
              {staffChild(
                selected ? `Editing ${esc(selected.id)}` : "New booking",
              )}
            </div>
          </div>
          {request && <RequestInForm request={request} />}
          <div className="registration-form-body">
            <section className="registration-section">
              <h3>Personal information</h3>
              <div className="registration-fields">
                {staffChild(
                  registrationTextField("Form No.", "formNumber", data, {
                    required: true,
                    placeholder: "JIP-0001",
                  }),
                )}
                {staffChild(
                  <label className="registration-field" htmlFor="registration-customerId">
                    <span>Customer ID</span>
                    <input
                      id="registration-customerId"
                      name="customerId"
                      defaultValue={data.customerId || ""}
                      placeholder="Generated automatically on save"
                      readOnly
                    />
                  </label>,
                )}
                {staffChild(
                  registrationTextField("Booking date", "bookingDate", data, {
                    type: "date",
                    required: true,
                  }),
                )}
                {staffChild(
                  registrationTextField("* Buyer name", "name", data, {
                    required: true,
                    full: true,
                    placeholder: "Enter full name",
                  }),
                )}
                {staffChild(
                  registrationTextField(
                    "Father / spouse / guardian name",
                    "guardianName",
                    data,
                    { full: true, placeholder: "For allotment letter" },
                  ),
                )}
                {staffChild(
                  registrationTextField("* Mobile number", "mobile", data, {
                    type: "tel",
                    required: true,
                    placeholder: "+91",
                  }),
                )}
                {staffChild(
                  registrationTextField("Email address (optional)", "email", data, {
                    type: "email",
                    placeholder: "name@example.com",
                  }),
                )}
                {staffChild(
                  registrationTextField("Address", "address", data, {
                    type: "textarea",
                    full: true,
                    maxlength: 180,
                    placeholder: "House, locality, city, PIN code",
                  }),
                )}
              </div>
            </section>
            <section className="registration-section">
              <h3>Booking details</h3>
              <div className="registration-fields">
                {/* No longer asked for; an older booking keeps the location it was saved with. */}
                {data.location && <input type="hidden" name="location" defaultValue={data.location} />}
                {staffChild(projectField)}
                <label className="registration-field" htmlFor="registration-block">
                  <span>Block</span>
                  <StaffSelect id="registration-block" name="block" data-registration-block="">
                    {registrationBlockOptions(data.project, data.block || "")}
                  </StaffSelect>
                </label>
                <input
                  type="hidden"
                  name="plotNumber"
                  defaultValue={asText(data.plotNumber || "")}
                  required
                />
                <RegistrationPicker initial={data} />
                <RegistrationAssociate key={"partner-" + (selected?.id || request?.id || "new")} bookingId={selected?.id} partnerId={request?.agentId} initial={data} />
                <BookingPrice key={selected?.id || request?.id || "new"} initial={data} existing={Boolean(selected)} />
                {staffChild(
                  registrationTextField(
                    "Booking amount",
                    "bookingAmount",
                    data,
                    {
                      type: "number",
                      required: true,
                      placeholder: "Enter amount",
                    },
                  ),
                )}
                {staffChild(
                  registrationChoice(
                    "Payment type",
                    "paymentPlan",
                    ["Full Payment", "Installments"],
                    data.paymentPlan || "Full Payment",
                    { full: true },
                  ),
                )}
                <EmiPlan initial={data} existing={Boolean(selected)} />
                {staffChild(
                  registrationChoice(
                    "Mode of payment",
                    "paymentMode",
                    ["Cheque", "RTGS / NEFT", "Cash", "UPI"],
                    data.paymentMode || "Cash",
                    { full: true },
                  ),
                )}
                <PaymentProof initial={data} />
                {staffChild(
                  registrationTextField("Remark", "remark", data, {
                    type: "textarea",
                    full: true,
                    maxlength: 240,
                    placeholder: "Any booking note or instruction",
                  }),
                )}
              </div>
            </section>
          </div>
          <div className="registration-submit">
            <button
              className="btn btn-outline"
              type="button"
              data-action="new-registration"
            >
              Clear form
            </button>
            {staffChild(
              selected ? (
                <>
                  <button
                    className="btn btn-soft"
                    type="button"
                    data-action="allotment-letter"
                    data-id={asText(selected.id)}
                  >
                    Allotment Letter
                  </button>
                </>
              ) : (
                ""
              ),
            )}
            <button className="btn btn-gold" type="submit">
              Submit information
            </button>
          </div>
        </form>
        <section className="panel registration-history">
          <div className="panel-head">
            <div>
              <h2>Saved registration bookings</h2>
              <div className="hint">
                {staffChild(records.length)}
                {" saved booking"}
                {staffChild(records.length === 1 ? "" : "s")}
                {" · Generate an allotment letter or print a payment receipt."}
              </div>
            </div>
          </div>
          <PagedList className="panel-body" label="bookings">{staffChild(history)}</PagedList>
        </section>
      </main>
    </StaffLayout>
  );
}

export {
  registrationData,
  todayInputValue,
  registrationProjectNames,
  registrationPrefix,
  Registration,
  registrationPlotPicker,
  registrationBlockOptions,
};
