import { PagedTable } from "./Paged.jsx";
import { showDate } from "./cellValue.jsx";
import { state } from "./state.js";
import { asText, staffChild, staffList, staffText } from "./viewProps.jsx";
import { esc, showNotice } from "./session.js";
import { specialSelect, specialField } from "./Daybook.jsx";
import { todayInputValue } from "./Registration.jsx";
import { formatMoney, moneyValue } from "./Dashboard.jsx";
import { recordStyles } from "./printStyles.js";
import { StaffLayout } from "./Layout.jsx";

const kisanPrefix = "KISAN_MANAGEMENT:";

const kisanViews = [
  ["add-kisan", "Add Kisan"],
  ["view-kisan", "View Kisan"],
  ["add-product", "Add Product"],
  ["view-product", "View Product"],
  ["kisan-ledger", "Kisan Ledger"],
];

function kisanData(record) {
  if (String(record?.notes || "").startsWith(kisanPrefix)) {
    try {
      return JSON.parse(record.notes.slice(kisanPrefix.length));
    } catch (_) {}
  }
  return {
    entity: "kisan",
    name: record?.title || "",
    mobile: record?.contact || "",
    reference: record?.reference || "",
  };
}

function kisanRecords(entity) {
  return state.records.filter(
    (record) =>
      record.module === "kisan" && kisanData(record).entity === entity,
  );
}

function kisanTabs() {
  return (
    <nav className="plot-tabs" aria-label="Land management actions">
      {staffChild(
        staffList(
          kisanViews.map(([view, label]) => (
            <button
              className={
                "plot-tab " +
                staffText(state.kisanView === view ? "active" : "")
              }
              data-action="kisan-view"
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

function kisanOptions(selected = "") {
  const names = kisanRecords("kisan").map(
    (record) => kisanData(record).name || record.title,
  );
  const values = ["Select Kisan", ...names];
  return specialSelect(
    "Kisan name & ID",
    "kisan",
    values,
    selected || "Select Kisan",
    { full: true },
  );
}

function KisanForm() {
  const selected = state.records.find(
      (record) => record.id === state.selectedId && record.module === "kisan",
    ),
    data = kisanData(selected);
  const isProduct = state.kisanView === "add-product";
  const fields = isProduct ? (
    <>
      {staffChild(kisanOptions(data.kisan))}
      {staffChild(
        specialField("Land name", "landName", data.landName, {
          required: true,
        }),
      )}
      {staffChild(
        specialField("Land area", "landArea", data.landArea, {
          required: true,
        }),
      )}
      {staffChild(
        specialField("Khasra no.", "khasra", data.khasra, { required: true }),
      )}
      {staffChild(
        specialField("Per Biswa area", "biswaArea", data.biswaArea, {
          type: "number",
        }),
      )}
      {staffChild(
        specialField("Per Biswa rate (₹)", "biswaRate", data.biswaRate, {
          type: "number",
        }),
      )}
      {staffChild(specialField("Biswansi", "biswansi", data.biswansi))}
      {staffChild(
        specialField("Per Bigha area", "bighaArea", data.bighaArea, {
          type: "number",
        }),
      )}
      {staffChild(
        specialField("Per Bigha rate (₹)", "bighaRate", data.bighaRate, {
          type: "number",
        }),
      )}
      {staffChild(
        specialField("Dealing amount", "dealingAmount", data.dealingAmount, {
          type: "number",
          required: true,
        }),
      )}
      {staffChild(
        specialField(
          "Payment gone date",
          "paymentGoneDate",
          data.paymentGoneDate,
          { type: "date" },
        ),
      )}
      {staffChild(
        specialField(
          "Cheque gone date",
          "chequeGoneDate",
          data.chequeGoneDate,
          { type: "date" },
        ),
      )}
      {staffChild(
        specialField(
          "Payment due date",
          "paymentDueDate",
          data.paymentDueDate,
          { type: "date" },
        ),
      )}
      {staffChild(
        specialField("Expense", "expense", data.expense, { type: "number" }),
      )}
      {staffChild(
        specialField("Land address", "address", data.address, {
          type: "textarea",
          full: true,
        }),
      )}
    </>
  ) : (
    <>
      {staffChild(
        specialField("Kisan name", "name", data.name, { required: true }),
      )}
      {staffChild(specialField("Father name", "fatherName", data.fatherName))}
      {staffChild(
        specialField("Mobile no.", "mobile", data.mobile, {
          type: "tel",
          required: true,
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
          "Registration date",
          "registrationDate",
          data.registrationDate || todayInputValue(),
          { type: "date" },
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
        specialField("Address", "address", data.address, {
          type: "textarea",
          full: true,
        }),
      )}
    </>
  );
  const title = isProduct ? "Product details" : "Kisan details";
  return (
    <section className="plot-form-layout">
      <form id="kisanForm" className="plot-form">
        <input
          type="hidden"
          name="id"
          defaultValue={asText(selected?.id || "")}
        />
        <input
          type="hidden"
          name="entity"
          defaultValue={staffText(isProduct ? "product" : "kisan")}
        />
        <div className="plot-form-head">
          <div>
            <h2>{asText(title)}</h2>
            <p>
              {staffChild(
                isProduct
                  ? "Record land and dealing details against a saved Kisan."
                  : "Add the Kisan contact and registration information.",
              )}
            </p>
          </div>
        </div>
        <div className="plot-form-body">
          <div className="plot-fields">{staffChild(fields)}</div>
        </div>
        <div className="plot-form-actions">
          <button
            className="btn btn-outline"
            type="button"
            data-action="kisan-reset"
          >
            Reset
          </button>
          {staffChild(
            selected && !isProduct ? (
              <button
                className="btn btn-soft"
                type="button"
                data-action="kisan-pdf"
                data-id={asText(selected.id)}
              >
                Download PDF
              </button>
            ) : (
              ""
            ),
          )}
          <button className="btn btn-gold" type="submit">
            {staffChild(
              selected ? "Update" : isProduct ? "Add product" : "Add Kisan",
            )}
          </button>
        </div>
      </form>
      <aside className="plot-aside">
        <h3>Land Management</h3>
        <p>
          Create the Kisan record first. It is then available in Add Product and
          Kisan Ledger.
        </p>
        <ul>
          <li>View Kisan lists registered people.</li>
          <li>View Product lists saved land dealings.</li>
          <li>Kisan Ledger tracks receipts and payments.</li>
        </ul>
      </aside>
    </section>
  );
}

function KisanTable({ entity }) {
  const products = entity === "product",
    records = kisanRecords(entity);
  const rows = staffList(
    records.map((record, index) => {
      const data = kisanData(record);
      return products ? (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>{asText(data.kisan)}</td>
          <td>
            <strong>{asText(data.landName)}</strong>
          </td>
          <td>{asText(data.landArea || "—")}</td>
          <td>{asText(data.khasra || "—")}</td>
          <td>{staffChild(formatMoney(moneyValue(data.dealingAmount)))}</td>
          <td>{asText(showDate(data.dealingDate) || "—")}</td>
          <td>
            <button
              className="btn btn-soft btn-small"
              data-action="kisan-edit"
              data-id={asText(record.id)}
              data-view="add-product"
            >
              Edit
            </button>
          </td>
        </tr>
      ) : (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>
            <strong>{asText(data.name)}</strong>
          </td>
          <td>{asText(data.fatherName || "—")}</td>
          <td>{asText(data.mobile || "—")}</td>
          <td>{asText(data.district || "—")}</td>
          <td>
            <button
              className="btn btn-outline btn-small"
              data-action="kisan-pdf"
              data-id={asText(record.id)}
            >
              PDF
            </button>
          </td>
          <td>
            <button
              className="btn btn-soft btn-small"
              data-action="kisan-edit"
              data-id={asText(record.id)}
              data-view="add-kisan"
            >
              Edit
            </button>
          </td>
        </tr>
      );
    }),
  );
  const headers = products
    ? [
        "S. No.",
        "Kisan",
        "Land name",
        "Area",
        "Khasra no.",
        "Dealing amount",
        "Dealing date",
        "Edit",
      ]
    : [
        "S. No.",
        "Kisan name",
        "Father name",
        "Mobile",
        "District",
        "PDF",
        "Edit",
      ];
  const label = products ? "View Product" : "View Kisan";
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{staffChild(label)}</h2>
          <div className="hint">
            {staffChild(records.length)}
            {" saved "}
            {staffChild(products ? "land dealing" : "Kisan")}
            {" record"}
            {staffChild(records.length === 1 ? "" : "s")}.
          </div>
        </div>
        <button
          className="btn btn-gold btn-small"
          data-action="kisan-view"
          data-view={staffText(products ? "add-product" : "add-kisan")}
        >
          {staffChild(products ? "Add Product" : "Add Kisan")}
        </button>
      </div>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                {staffChild(
                  staffList(
                    headers.map((header) => <th>{staffChild(header)}</th>),
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan={staffText(headers.length)} className="empty">
                      No records found.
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

function downloadKisanPdf(id, targetWindow = null) {
  const record = state.records.find(
    (item) =>
      item.id === id &&
      item.module === "kisan" &&
      kisanData(item).entity === "kisan",
  );
  if (!record) {
    targetWindow?.close();
    showNotice("This Kisan profile could not be found.", "error");
    return;
  }
  const data = kisanData(record),
    value = (item) =>
      item === undefined ||
      item === null ||
      item === "" ||
      item === "Select state"
        ? "—"
        : esc(item);
  const fields = [
    ["Kisan record ID", record.id],
    ["Kisan name", data.name || record.title],
    ["Father name", data.fatherName],
    ["Mobile number", data.mobile || record.contact],
    ["Emergency mobile number", data.emergencyMobile],
    ["Registration date", data.registrationDate],
    ["State", data.state],
    ["District", data.district],
    ["Address", data.address],
  ];
  const rows = staffList(
    fields.map(([label, item]) => (
      <tr>
        <th>{asText(label)}</th>
        <td>{staffChild(value(item))}</td>
      </tr>
    )),
  );
  const popup =
    targetWindow || window.open("", "_blank", "width=860,height=760");
  if (!popup) {
    showNotice(
      "Your browser blocked the Kisan PDF window. Please allow pop-ups and try again.",
      "error",
    );
    return;
  }
  popup.document.open();
  popup.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Kisan Profile ${esc(data.name || record.id)}</title><style>${recordStyles}</style></head><body><header class="head"><div class="brand">JIGYASA GROUP OF COMPANIES</div><h1 class="title">Kisan Profile</h1><div class="sub">Complete Kisan registration details · Generated ${esc(new Date().toLocaleString("en-IN"))}</div></header><table><tbody>${rows}</tbody></table><footer class="foot">This document is generated from the saved Kisan profile. In the print dialog, choose “Save as PDF” to download it.</footer></body></html>`,
  );
  popup.document.close();
  popup.focus();
  popup.print();
}

function KisanLedger() {
  const people = kisanRecords("kisan").map(
      (record) => kisanData(record).name || record.title,
    ),
    records = kisanRecords("ledger");
  const selected = records.find(record => record.id === state.selectedId);
  const entry = selected ? kisanData(selected) : {};
  if (entry.kisan && !people.includes(entry.kisan)) people.push(entry.kisan);
  const rows = staffList(
    records.map((record, index) => {
      const data = kisanData(record);
      return (
        <tr>
          <td className="muted">{staffChild(index + 1)}</td>
          <td>{asText(data.kisan)}</td>
          <td>{staffChild(formatMoney(moneyValue(data.amount)))}</td>
          <td>{asText(data.description || "—")}</td>
          <td>{asText(data.direction)}</td>
          <td>{asText(data.mode)}</td>
          <td>{asText(showDate(data.date))}</td>
          <td>
            <button type="button" className="btn btn-outline btn-small" data-action="edit-ledger-amount"
              data-form="kisanLedgerForm" data-id={asText(record.id)}>Edit amount</button>
          </td>
        </tr>
      );
    }),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Kisan Ledger</h2>
          <div className="hint">
            Record all payments, cheque dates, payment due dates, and expenses
            for each Kisan.
          </div>
        </div>
      </div>
      <form id="kisanLedgerForm" className="panel-body">
        <input type="hidden" name="id" defaultValue={asText(selected?.id)} />
        <div className="plot-fields">
          {staffChild(
            specialSelect(
              "Kisan",
              "kisan",
              ["Select Kisan", ...people],
              entry.kisan || "Select Kisan",
            ),
          )}
          {staffChild(
            specialField("Payment date", "date", entry.date || todayInputValue(), {
              type: "date",
              required: true,
            }),
          )}
          {staffChild(
            specialField("Amount", "amount", entry.amount || "", {
              type: "number",
              required: true,
            }),
          )}
          {staffChild(
            specialSelect(
              "Receipt / payment",
              "direction",
              ["Receipt", "Payment"],
              entry.direction || "Receipt",
            ),
          )}
          {staffChild(
            specialSelect(
              "Mode",
              "mode",
              ["Cash", "Bank", "Cheque", "UPI"],
              entry.mode || "Cash",
            ),
          )}
          {staffChild(
            specialField("Cheque gone date", "chequeGoneDate", entry.chequeGoneDate || "", {
              type: "date",
            }),
          )}
          {staffChild(
            specialField("Payment due date", "paymentDueDate", entry.paymentDueDate || "", {
              type: "date",
            }),
          )}
          {staffChild(
            specialField("Expense", "expense", entry.expense || "", { type: "number" }),
          )}
          {staffChild(
            specialField("Description", "description", entry.description || "", { full: true }),
          )}
        </div>
        <div className="plot-form-actions">
          {selected && <button type="button" className="btn btn-outline" data-action="clear-ledger-edit">Cancel edit</button>}
          <button className="btn btn-gold" type="submit">
            {selected ? "Update ledger entry" : "Save ledger entry"}
          </button>
        </div>
      </form>
      <div className="panel-body">
        <div className="plot-table-wrap">
          <PagedTable className="plot-table">
            <thead>
              <tr>
                <th>S. No.</th>
                <th>{"Kisan ID / Name"}</th>
                <th>Amount</th>
                <th>Description</th>
                <th>Receive</th>
                <th>Mode</th>
                <th>Payment Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffChild(
                rows || (
                  <tr>
                    <td colSpan="8" className="empty">
                      No records found.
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

function KisanManagement() {
  const content =
    state.kisanView === "add-kisan" || state.kisanView === "add-product" ? (
      <KisanForm />
    ) : state.kisanView === "view-kisan" ? (
      <KisanTable entity="kisan" />
    ) : state.kisanView === "view-product" ? (
      <KisanTable entity="product" />
    ) : (
      <KisanLedger />
    );
  return (
    <StaffLayout>
      <section className="page-head">
        <div>
          <div className="eyebrow">LAND MANAGEMENT</div>
          <h1>Land Management · Kisan</h1>
          <p className="hint">
            Register Kisān details, land products, and transactions from one
            organized workspace.
          </p>
        </div>
        <div className="action-row">
          <button
            className="btn btn-outline"
            data-action="kisan-view"
            data-view="view-kisan"
          >
            View Kisan
          </button>
          <button
            className="btn btn-gold"
            data-action="kisan-view"
            data-view="add-kisan"
          >
            Add Kisan
          </button>
        </div>
      </section>
      {staffChild(kisanTabs())}
      {staffChild(content)}
    </StaffLayout>
  );
}

export { KisanManagement, kisanData, kisanPrefix, downloadKisanPdf };
