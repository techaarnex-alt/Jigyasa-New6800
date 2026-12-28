import { useUpdates } from "./liveSignals.js";
import { useCallback, useEffect, useState } from "react";
import { api, roleLabel, showNotice } from "./session.js";
import { state, modules } from "./state.js";
import { ProofButton } from "./UpiProof.jsx";

const notesPattern = /^([A-Z_]+:{1,2})(\{[\s\S]*\})$/;
const fixed = /^(entity|registrationId|commissionSource|siteAddress|partner|partnerName|partnerCommission|plcAmount|totalPrice)$|Proof$|password/i;
const proofs = [["upiProof", "UPI proof"], ["chequeProof", "Cheque photo"], ["bankProof", "Transfer receipt"]];
const pageSize = 15;

const moduleName = (id) => modules.find((item) => item.id === id)?.label || id;
const when = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
const label = (name) => name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

function details(record) {
  const match = notesPattern.exec(record.notes || "");
  if (!match) return null;
  try {
    return JSON.parse(match[2]);
  } catch {
    return null;
  }
}

function lockedFields(record, data) {
  if (record.module === "registration") return ["project", "block", "plotNumber", "customerId"];
  if (record.module !== "plot-management") return [];
  return data.entity === "plot" ? ["project", "block", "number"] : ["name", "project"];
}

function Field({ name, title, value, disabled, type = "text", options, wide }) {
  return (
    <label className={"registration-field" + (wide ? " full" : "")}>
      <span>{title || label(name)}</span>
      {options ? (
        <select name={name} defaultValue={value} disabled={disabled}>
          {options.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea name={name} defaultValue={value} disabled={disabled} />
      ) : (
        <input name={name} type={type} defaultValue={value} disabled={disabled} />
      )}
    </label>
  );
}

// A list with search, where each row opens into its full form.
function Rows({ items, heading, sub, search, children, empty = "Nothing saved here yet." }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState("");
  const [page, setPage] = useState(0);
  const found = items.filter((item) => search(item).toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const current = Math.min(page, pages - 1);
  return (
    <>
      <input
        className="search"
        placeholder="Search"
        aria-label="Search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(0);
        }}
      />
      {found.slice(current * pageSize, (current + 1) * pageSize).map((item) => (
        <article className="admin-row" key={item.id || item.username}>
          <div className="admin-row-head">
            <div>
              <strong>{heading(item)}</strong>
              <div className="hint">{sub(item)}</div>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-small"
              onClick={() => setOpen(open === (item.id || item.username) ? "" : item.id || item.username)}
            >
              {open === (item.id || item.username) ? "Close" : "Open"}
            </button>
          </div>
          {open === (item.id || item.username) && children(item)}
        </article>
      ))}
      {!found.length && <div className="empty">{empty}</div>}
      {pages > 1 && (
        <div className="action-row">
          <button type="button" className="btn btn-outline btn-small" disabled={!current} onClick={() => setPage(current - 1)}>Previous</button>
          <span className="hint">{`Page ${current + 1} of ${pages}`}</span>
          <button type="button" className="btn btn-outline btn-small" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

function EditForm({ unlocked, onSave, children, extra, saveLabel = "Save changes", saveable = true }) {
  return (
    <form
      className="admin-edit"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(Object.fromEntries(new FormData(event.currentTarget)), event.currentTarget);
      }}
    >
      <div className="registration-fields">{children}</div>
      <div className="action-row">
        {saveable && (
          <button className="btn btn-gold" type="submit" disabled={!unlocked}>{saveLabel}</button>
        )}
        {extra}
        {!unlocked && <span className="hint">Locked. Enter the edit password at the top.</span>}
      </div>
    </form>
  );
}

export function AdminCenter() {
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState("activity");
  const [data, setData] = useState(null);
  const [secret, setSecret] = useState("");
  const update = useUpdates();

  const load = useCallback(async () => {
    const [records, users, sales] = await Promise.all([api("/api/records"), api("/api/users"), api("/api/sales-commission")]);
    // Other screens read from the same copy.
    state.records = records.records;
    state.activity = records.activity || [];
    state.bookingRequests = records.bookingRequests || [];
    state.users = users.users;
    setData({ records: records.records, activity: records.activity || [], users: users.users, sales });
  }, []);

  useEffect(() => {
    load().catch((error) => showNotice(error.message, "error"));
    api("/api/admin-center/status").then((result) => setUnlocked(result.unlocked), () => {});
  }, [load, update]);

  async function run(path, body, done = "Saved.") {
    try {
      const result = await api(path, { method: "POST", body: JSON.stringify(body) });
      if (result.credential) setSecret(`${result.credential.username}  /  ${result.credential.password}`);
      await load();
      showNotice(done);
      return true;
    } catch (error) {
      if (/edit password first/i.test(error.message)) setUnlocked(false);
      showNotice(error.message, "error");
      return false;
    }
  }

  async function unlock(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api("/api/admin-center/unlock", { method: "POST", body: JSON.stringify({ password: new FormData(form).get("editPassword") }) });
      setUnlocked(true);
      showNotice("Editing is unlocked for 10 minutes.");
    } catch (error) {
      form.reset();
      showNotice(error.message, "error");
    }
  }

  async function lock() {
    await api("/api/admin-center/lock", { method: "POST", body: "{}" });
    setUnlocked(false);
    setSecret("");
  }

  if (!data) return <div className="panel panel-body">Loading admin records…</div>;

  const moduleIds = [...new Set(["registration", "plot-management", ...data.records.map((record) => record.module)])];
  const staff = data.users.filter((user) => user.role !== "Sales Agent");
  const tabs = [
    ["activity", "Daily activity", data.activity.length],
    ["logins", "Login IDs", staff.length],
    ["associates", "Sales partners", data.sales.agents.length],
    ["tasks", "Partner tasks", data.sales.tasks.length],
    ["commissions", "Sales & commission", data.sales.assignments.length],
    ...moduleIds.map((id) => [id, moduleName(id), data.records.filter((record) => record.module === id).length]),
  ];

  function recordView(record) {
    const fields = details(record);
    const locked = fields ? lockedFields(record, fields) : [];
    const plot = record.module === "plot-management";
    return (
      <EditForm
        key={record.updatedAt + String(unlocked)}
        unlocked={unlocked}
        onSave={(values) => {
          const changed = {};
          const summary = {};
          for (const [name, value] of Object.entries(values)) {
            if (name.startsWith("d.")) changed[name.slice(2)] = value;
            else summary[name] = value;
          }
          run("/api/admin-center/record", { id: record.id, ...summary, details: changed });
        }}
        extra={proofs.map(([key, text]) => fields?.[key] && <ProofButton key={key} id={fields[key]} label={text} />)}
      >
        {record.module !== "registration" && (
          <>
            <Field name="title" value={record.title} disabled={!unlocked || plot} />
            <Field name="contact" value={record.contact} disabled={!unlocked || plot} />
            <Field name="reference" value={record.reference} disabled={!unlocked || plot} />
            <Field name="amount" value={record.amount} disabled={!unlocked} />
          </>
        )}
        <Field name="status" value={record.status} disabled={!unlocked} />
        {fields
          ? Object.entries(fields)
              .filter(([name, value]) => !/password|Proof$/i.test(name) && (value === null || typeof value !== "object"))
              .map(([name, value]) => (
                <Field
                  key={name}
                  name={"d." + name}
                  title={label(name)}
                  value={String(value ?? "")}
                  disabled={!unlocked || fixed.test(name) || locked.includes(name)}
                />
              ))
          : <Field name="notes" value={record.notes} disabled={!unlocked} type="textarea" wide />}
      </EditForm>
    );
  }

  let body;
  if (tab === "activity")
    body = (
      <Rows
        key={tab}
        items={data.activity}
        search={(item) => `${item.action} ${moduleName(item.module)} ${item.title} ${item.by} ${when(item.at)}`}
        heading={(item) => `${item.action} · ${moduleName(item.module)} · ${item.title || "—"}`}
        sub={(item) => `${when(item.at)} · by ${item.by || "—"}`}
      >
        {(item) => <p className="hint">{[item.reference, item.status].filter(Boolean).join(" · ") || "No other details."}</p>}
      </Rows>
    );
  else if (tab === "logins")
    body = (
      <>
        <EditForm
          unlocked={unlocked}
          saveLabel="Create login ID"
          onSave={async (values, form) => {
            // Creating a login needs the same unlock as editing.
            if (await run("/api/admin-center/create-user", values, "Login ID created.")) form.reset();
          }}
        >
          <Field name="name" title="Account holder name" value="" disabled={!unlocked} />
          <Field name="role" title="Access type" value="Employee" options={["Employee", "Franchise", "Partner", "Account"]} disabled={!unlocked} />
          <Field name="username" title="Login ID" value="" disabled={!unlocked} />
          <Field name="password" title="Password (8+ with A, a, 1)" value="" type="password" disabled={!unlocked} />
        </EditForm>
        <Rows
          key={tab}
          items={staff}
          search={(user) => `${user.name} ${user.username} ${user.role}`}
          heading={(user) => `${user.name} (${user.username})`}
          sub={(user) => `${roleLabel(user.role)} · created ${when(user.createdAt)}`}
        >
          {(user) => (
            <EditForm key={String(unlocked)} unlocked={unlocked} onSave={(values) => run("/api/admin-center/user", { username: user.username, ...values })}>
              <Field name="name" value={user.name} disabled={!unlocked} />
              {!/admin/i.test(user.role) && <Field name="password" title="New password (blank = no change)" value="" type="password" disabled={!unlocked} />}
            </EditForm>
          )}
        </Rows>
      </>
    );
  else if (tab === "associates")
    body = (
      <>
        <p className="hint">New partner IDs are created under Partner Management → Create Partner Account.</p>
        <Rows
          key={tab}
          items={data.sales.agents}
          search={(agent) => `${agent.name} ${agent.id} ${agent.username} ${agent.mobile}`}
          heading={(agent) => `${agent.name} (${agent.id})`}
          sub={(agent) => `Login ID ${agent.username} · ${agent.mobile} · ${agent.active ? "Active" : "Inactive"}`}
        >
          {(agent) => (
            <EditForm
              key={String(unlocked) + agent.name + agent.mobile}
              unlocked={unlocked}
              onSave={(values) => run("/api/admin-center/sales", { action: "edit-agent", id: agent.id, ...values })}
              extra={
                <>
                  <button type="button" className="btn btn-soft" disabled={!unlocked} onClick={() => run("/api/admin-center/sales", { action: "reveal-password", id: agent.id }, "Password shown at the top.")}>View password</button>
                  <button type="button" className="btn btn-soft" disabled={!unlocked} onClick={() => run("/api/admin-center/sales", { action: "reset-agent", id: agent.id }, "New password shown at the top.")}>Reset password</button>
                  <button type="button" className="btn btn-outline" disabled={!unlocked} onClick={() => run("/api/admin-center/sales", { action: "agent-active", id: agent.id, active: !agent.active })}>{agent.active ? "Deactivate" : "Activate"}</button>
                </>
              }
            >
              {["name", "mobile", "email", "address", "bankName", "holder", "bankNumber", "ifsc", "upi"].map((name) => (
                <Field key={name} name={name} value={agent[name] || ""} disabled={!unlocked} />
              ))}
              <Field name="joined" value={agent.joined} type="date" disabled={!unlocked} />
              <Field name="designation" value={agent.designation} options={["Sales Partner", "Broker", "Channel Partner"]} disabled={!unlocked} />
              <Field name="rate" title="Commission %" value={agent.rate == null ? "" : String(agent.rate / 100)} disabled={!unlocked} />
            </EditForm>
          )}
        </Rows>
      </>
    );
  else if (tab === "tasks") {
    const names = new Map(data.sales.agents.map((agent) => [agent.id, agent.name]));
    body = (
      <Rows
        key={tab}
        items={data.sales.tasks}
        search={(task) => `${task.title} ${names.get(task.agentId)} ${task.status}`}
        heading={(task) => task.title}
        sub={(task) => `${names.get(task.agentId)} · ${task.status}${task.due ? " · due " + task.due : ""}`}
      >
        {(task) => (
          <EditForm
            key={String(unlocked) + task.status}
            unlocked={unlocked}
            onSave={(values) => run("/api/admin-center/sales", { action: "edit-task", id: task.id, ...values })}
            extra={<button type="button" className="btn btn-outline" disabled={!unlocked} onClick={() => run("/api/admin-center/sales", { action: "delete-task", id: task.id }, "Task deleted.")}>Delete</button>}
          >
            <Field name="title" title="Task" value={task.title} disabled={!unlocked} />
            <Field name="due" title="Due date" value={task.due} type="date" disabled={!unlocked} />
            <Field name="status" value={task.status} options={["Pending", "Done"]} disabled={!unlocked} />
            <Field name="details" value={task.details} type="textarea" wide disabled={!unlocked} />
          </EditForm>
        )}
      </Rows>
    );
  } else if (tab === "commissions") {
    const money = (cents) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format((cents || 0) / 100);
    body = (
      <>
        <p className="hint">Commission approvals and payments are changed under Partner Management, where each step is recorded.</p>
        <Rows
          key={tab}
          items={data.sales.assignments}
          search={(sale) => `${sale.agentName} ${sale.project} ${sale.plotNumber} ${sale.customer} ${sale.status}`}
          heading={(sale) => `${sale.agentName} · ${[sale.project, sale.block, sale.plotNumber].filter(Boolean).join(" / ")}`}
          sub={(sale) => `${sale.customer || "—"} · ${sale.saleStatus} · ${sale.status}`}
        >
          {(sale) => <p className="hint">{`Sale value ${money(sale.net)} · Received ${money(sale.received)} · Commission ${money(sale.earned)} · Paid ${money(sale.paid)} · Pending ${money(sale.pending)}`}</p>}
        </Rows>
      </>
    );
  } else
    body = (
      <Rows
        key={tab}
        items={data.records.filter((record) => record.module === tab)}
        search={(record) => `${record.title} ${record.contact} ${record.reference} ${record.status} ${record.notes}`}
        heading={(record) => record.title}
        sub={(record) => [record.reference, record.contact, record.status, "updated " + when(record.updatedAt)].filter(Boolean).join(" · ")}
      >
        {recordView}
      </Rows>
    );

  return (
    <>
      <section className="page-head">
        <div>
          <div className="eyebrow">ADMIN PANEL</div>
          <h1>All company records</h1>
          <p className="hint">Everything entered in the software. Open a record to see it; unlock to edit.</p>
        </div>
        {unlocked ? (
          <button type="button" className="btn btn-outline" onClick={lock}>Lock editing</button>
        ) : (
          <form className="action-row" onSubmit={unlock}>
            <input className="search" type="password" name="editPassword" placeholder="Edit password" aria-label="Edit password" autoComplete="off" required />
            <button className="btn btn-gold" type="submit">Unlock editing</button>
          </form>
        )}
      </section>
      {secret && (
        <div className="panel panel-body">
          <strong>{"Login ID / password: " + secret}</strong>{" "}
          <button type="button" className="btn btn-outline btn-small" onClick={() => setSecret("")}>Hide</button>
        </div>
      )}
      <nav className="admin-tabs" aria-label="Sections">
        {tabs.map(([id, text, count]) => (
          <button type="button" key={id} className={"btn btn-small " + (tab === id ? "btn-gold" : "btn-outline")} onClick={() => setTab(id)}>
            {`${text} (${count})`}
          </button>
        ))}
      </nav>
      <section className="panel panel-body admin-body">{body}</section>
    </>
  );
}
