import { showNotice } from "./session.js";
import { openBookingRequest } from "./BookingRequests.jsx";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiArrowUpRight, FiBell, FiCalendar, FiDownload, FiFilter, FiPlus, FiRefreshCw, FiSearch, FiUsers, FiX } from 'react-icons/fi';
import config from '../../features/sales-commission/partner-portal.json';
import { dateISO, money, range } from '../../features/sales-commission/reports.js';
import { exportSalesExcel, exportSalesPdf } from '../../features/sales-commission/exports.js';
import { emiSchedule } from './emi.js';
import { state } from './state.js';
import { cellValue, showDateTime, showMonth } from './cellValue.jsx';
import { viewingPartner } from './partnerView.js';
import { OpenPartnerButton } from './OpenPartnerButton.jsx';
import { byPlotNumber, PlotCard, plotCardStatuses, PlotLegend, plotSummary } from './PlotCards.jsx';
import './partner-business.css';

const endpoint = '/api/sales-commission';
const labels = config.sections;
const date = value => showDateTime(value) || '—';
const internalFields = /^(id|section|key|sourceKey|plotKey|plotId|agentId|bookingId|entity|state|overrid.*|history|payments|file|source|approval|registeredBooking|registrationTotal|fileType|updatedAt)$/;
const sum = (rows, key) => rows.reduce((n, r) => n + (Number(r[key]) || 0), 0);
const nav = section => ({ 'data-action': 'switch', 'data-module': 'sales-commission-' + section });
const Badge = ({ children }) => <span className={'pb-badge ' + (/paid|verified|converted|completed|available|active|achieved/i.test(children) ? 'good' : /lost|reject|cancel|inactive|overdue|reversed/i.test(children) ? 'bad' : 'waiting')}>{children || 'Pending'}</span>;
const Panel = ({ title, extra, children }) => <section className="panel pb-panel"><div className="panel-head"><h2>{title}</h2>{extra}</div><div className="panel-body">{children}</div></section>;
const Empty = ({ children = 'No records yet. Saved records will appear here.' }) => <div className="pb-empty"><FiSearch /><p>{children}</p></div>;
const Button = ({ children, ...props }) => <button type="button" className="btn btn-outline btn-small" {...props}>{children}</button>;

function Table({ columns, rows, render, search, onOpen }) {
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => rows.filter(row => !search || JSON.stringify(row).toLowerCase().includes(search.toLowerCase())), [rows, search]);
  useEffect(() => setPage(0), [search]);
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / 12) - 1));
  if (!filtered.length) return <Empty />;
  return <><div className="pb-table-wrap"><table className="pb-table stack-table"><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}{onOpen && <th>Details</th>}</tr></thead><tbody>{filtered.slice(current * 12, current * 12 + 12).map((row, i) => <tr key={row.id || i}>{render(row).map((cell, n) => <td key={n} data-label={columns[n]}>{cellValue(cell) ?? '—'}</td>)}{onOpen && <td data-label="Details"><Button onClick={() => onOpen(row)}>Open <FiArrowUpRight /></Button></td>}</tr>)}</tbody></table></div><div className="pb-pagination"><span>{filtered.length} {filtered.length === 1 ? 'record' : 'records'} · Page {current + 1} of {Math.ceil(filtered.length / 12)}</span><Button disabled={!current} onClick={() => setPage(current - 1)}>Previous</Button><Button disabled={(current + 1) * 12 >= filtered.length} onClick={() => setPage(current + 1)}>Next</Button></div></>;
}

function Bars({ title, values, format = money }) {
  const max = Math.max(1, ...values.map(v => v.value));
  return <Panel title={title}>{values.length ? <div className="pb-bars">{values.map(v => <div className="pb-bar-row" key={v.label}><span>{v.label}</span><div className="pb-track"><div style={{ width: Math.max(v.value ? 1 : 0, v.value / max * 100) + '%' }} /></div><strong>{format(v.value)}</strong></div>)}</div> : <Empty>No activity in this period.</Empty>}</Panel>;
}

function Editor({ section, initial, portal, admin, busy, save, close }) {
  const def = config.forms[section];
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError('');
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    if (input.file?.size) {
      const file = input.file;
      if (file.size > 2097152) return setError('Choose a file smaller than 2 MB.');
      input.file = { name: file.name, type: file.type, data: await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = reject; reader.readAsDataURL(file); }) };
    } else delete input.file;
    try { await save({ ...input, id: initial?.id, section, action: 'portal-save' }); if (section === 'bookings') showNotice('Booking request sent to the administrator.'); close(); } catch (e) { setError(e.message); }
  }
  const projects = [...new Set(portal.inventory.filter(p => p.entity === 'project').map(p => p.name))];
  return <div className="pb-modal-backdrop"><section className="pb-modal" role="dialog" aria-modal="true" aria-labelledby="pb-form-title"><div className="panel-head"><h2 id="pb-form-title">{initial ? 'Edit' : 'Add'} · {labels[section]}</h2><Button aria-label="Close form" onClick={close}><FiX /></Button></div><form onSubmit={submit}><div className="plot-fields">
    {admin && <label className="plot-field"><span>Partner {['resources','notifications'].includes(section) ? '(blank = all)' : ''}</span><select name="agentId" defaultValue={initial?.agentId || ''} required={!['resources','notifications'].includes(section)}><option value="">Select partner</option>{portal.controls.map(p => <option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}</select></label>}
    {def.fields.map(([key, label, type, required, options]) => <label className={'plot-field ' + (type === 'textarea' ? 'full' : '')} key={key}><span>{label}</span>{['select','choice','project','plot'].includes(type) ? <select name={key} required={required} defaultValue={initial?.[key] || (type === 'select' ? def.statuses[0] : '')}><option value="">Choose…</option>{(type === 'select' ? def.statuses.map(s => [s,s]) : type === 'choice' ? options.map(s => [s,s]) : type === 'project' ? projects.map(s => [s,s]) : portal.inventory.filter(p => p.entity === 'plot' && p.status === 'Available').map(p => [p.id, `${p.project} / ${p.block || '—'} / ${p.number} · ${money(Math.round(Number(p.saleValue || 0) * 100))}`])).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select> : type === 'textarea' ? <textarea name={key} required={required} maxLength={2000} defaultValue={initial?.[key] || ''} rows={3} /> : <input name={key} type={type} required={required && !(type === 'file' && initial?.fileName)} accept={type === 'file' ? 'application/pdf,image/jpeg,image/png' : undefined} min={type === 'number' ? 0 : undefined} step={type === 'number' ? '.01' : undefined} maxLength={200} defaultValue={type === 'file' ? undefined : type === 'number' && initial ? (initial[key] || 0) / 100 : initial?.[key] || ''} />}</label>)}
    </div>{error && <p role="alert" className="pb-error">{error}</p>}<div className="action-row"><button className="btn btn-gold" disabled={busy}>{busy ? 'Saving…' : section === 'bookings' && !admin ? 'Send booking request' : 'Save record'}</button><Button onClick={close}>Cancel</Button></div></form></section></div>;
}

function AdminControls({ data, save, busy, search, download }) {
  const portal = data.portal;
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const agent = portal.controls.find(p => p.id === selected);
  async function control(event) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    try { await save({ action: 'portal-control', agentId: selected, permissions: form.getAll('permissions'), projects: form.getAll('projects'), sponsorId: form.get('sponsorId'), kyc: form.get('kyc'), level: form.get('level') }); } catch (e) { setError(e.message); }
  }
  return <><Panel title="Partner access & project assignments"><p>Choose a partner to manage their portal. New accounts have all business sections; all projects are open to them until you untick some. While every project is ticked, new projects are added automatically.</p><div className="pb-chooser"><label className="plot-field"><span>Partner</span><select aria-label="Partner account" value={selected} onChange={e => setSelected(e.target.value)}><option value="">Choose partner</option>{portal.controls.map(p => <option key={p.id} value={p.id}>{p.name} · {p.id} {p.active ? '' : '(inactive)'}</option>)}</select></label>{agent && <OpenPartnerButton id={agent.id} name={agent.name} />}</div>{agent && <form key={agent.id + JSON.stringify(agent)} onSubmit={control}><div className="plot-fields"><label className="plot-field"><span>Sponsor / reporting partner</span><select name="sponsorId" defaultValue={agent.sponsorId}><option value="">No sponsor</option>{portal.controls.filter(a => a.id !== agent.id).map(a => <option key={a.id} value={a.id}>{a.name} · {a.id}</option>)}</select></label><label className="plot-field"><span>KYC verification</span><select name="kyc" defaultValue={agent.kyc}>{['Pending','Verified','Rejected'].map(s => <option key={s}>{s}</option>)}</select></label><label className="plot-field"><span>Partner level / rank</span><input name="level" defaultValue={agent.level} maxLength={60} /></label></div><fieldset><legend>Allowed business sections</legend><div className="pb-checkboxes">{Object.entries(labels).map(([id,label]) => <label key={id}><input type="checkbox" name="permissions" value={id} defaultChecked={agent.permissions.includes(id)} />{label}</label>)}</div></fieldset><fieldset><legend>Assigned projects</legend><div className="pb-checkboxes">{portal.inventory.filter(p => p.entity === 'project').map(p => <label key={p.id}><input type="checkbox" name="projects" value={p.name} defaultChecked={agent.projects.includes(p.name)} />{p.name}</label>)}</div>{!portal.inventory.some(p => p.entity === 'project') && <p>Create projects in Plot Management first.</p>}</fieldset>{error && <p className="pb-error" role="alert">{error}</p>}<button className="btn btn-gold" disabled={busy}>Save partner access</button></form>}</Panel>
    {portal.legacyAccounts.length > 0 && <Panel title="Existing partner accounts"><p>Enable the business portal for an older account while keeping its login ID and password.</p>{portal.legacyAccounts.map(a => <div className="action-row" key={a.username}><span>{a.name} · {a.username}</span><Button disabled={busy} onClick={() => save({ action:'portal-upgrade',username:a.username }).catch(e => setError(e.message))}>Enable partner portal</Button></div>)}</Panel>}
    <Panel title="Resources, targets & announcements"><div className="action-row">{['resources','targets','notifications'].map(section => <Button key={section} onClick={() => setEditor({ section })}><FiPlus />{labels[section]}</Button>)}</div></Panel>
    <Panel title="Partner requests & activity"><Table search={search} columns={['Partner','Section','Subject','Status','Review']} rows={portal.rows} render={row => [portal.controls.find(p => p.id === row.agentId)?.name || 'All partners', labels[row.section], row.name, <Badge>{row.status}</Badge>, <div className="action-row">{state.bookingRequests.filter(r => r.id === row.id && !r.unavailable).map(r => <button type="button" key={r.id} className="btn btn-gold btn-small" onClick={() => openBookingRequest(r)}>Fill registration form</button>)}{row.fileName && <Button onClick={() => download(row)}>Download</Button>}{(config.forms[row.section]?.adminOnly || ['leads','visits'].includes(row.section)) && <Button onClick={() => setEditor({ section: row.section, initial: row })}>Edit</Button>}<form onSubmit={async e => { e.preventDefault(); const form = e.currentTarget; try { await save({ ...Object.fromEntries(new FormData(form)), action: 'portal-review', id: row.id }); } catch (err) { setError(err.message); } }}><select name="status" aria-label="Review status" defaultValue={row.status}>{config.forms[row.section]?.statuses.map(s => <option key={s}>{s}</option>)}</select><input name="response" aria-label="Administrator response" placeholder="Response / review notes" defaultValue={row.response || ''} maxLength={2000} />{row.section === 'bookings' && <input name="bookingId" aria-label="Registration record ID" placeholder="Saved Registration ID" defaultValue={row.bookingId || ''} />}<button className="btn btn-outline btn-small" disabled={busy}>Save review</button></form></div>]} /></Panel>
    {editor && <Editor {...editor} portal={portal} admin busy={busy} save={save} close={() => setEditor(null)} />}
  </>;
}

export default function PartnerBusinessPortal({ section, admin, api, notify }) {
  const [data, setData] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(''), [period, setPeriod] = useState('all'), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [editor, setEditor] = useState(null), [detail, setDetail] = useState(null), [calendar, setCalendar] = useState(false), [month, setMonth] = useState(dateISO().slice(0,7));
  const [plotStatus, setPlotStatus] = useState(''), [project, setProject] = useState('');
  const load = useCallback(async () => { const next = await api(endpoint); setData(next); setError(''); if (!admin && next.portal.permissions) state.user.permissions = next.portal.permissions; }, [api, admin]);
  useEffect(() => { let active = true; const refresh = async () => { try { const next = await api(endpoint); if (active) { setData(next); setError(''); } } catch (e) { if (active) { setData(null); setError(e.message); } } }; const onReturn = () => { if (!document.hidden) refresh(); }; refresh(); const timer = setInterval(onReturn, 15000); window.addEventListener('focus', onReturn); document.addEventListener('visibilitychange', onReturn); return () => { active = false; clearInterval(timer); window.removeEventListener('focus', onReturn); document.removeEventListener('visibilitychange', onReturn); }; }, [api]);
  useEffect(() => { setSearch(''); setEditor(null); setDetail(null); }, [section]);
  async function save(input) { setBusy(true); try { const result = await api(endpoint, { method: 'POST', body: JSON.stringify(input) }); await load(); notify('Saved successfully.'); return result; } finally { setBusy(false); } }
  async function download(row) { try { const { file } = await api(endpoint, { method: 'POST', body: JSON.stringify({ action: 'portal-file', id: row.id }) }); const bytes = Uint8Array.from(atob(file.data), c => c.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: file.type })); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } catch (e) { notify(e.message, 'error'); } }
  if (!data) return <div className="panel panel-body" role="status">{error || 'Loading partner business records…'}{error && <Button onClick={() => load().catch(e => setError(e.message))}>Retry</Button>}</div>;
  const portal = data.portal;
  const viewOnly = viewingPartner();
  if (!admin && section !== 'overview' && !portal.permissions.includes(section)) return <Panel title="Access restricted"><p>Your administrator has disabled this business section.</p></Panel>;
  const [start, end] = period === 'year' ? [dateISO().slice(0,4) + '-01-01', dateISO()] : range(period, from, to);
  const within = value => { const day = String(value || '').slice(0,10); return (!start || day >= start) && (!end || day <= end); };
  const sales = data.assignments.filter(s => s.status !== 'Cancelled' && s.status !== 'Rejected' && within(s.soldDate || s.bookedDate || s.createdAt));
  const records = portal.rows.filter(r => within(r.createdAt));
  const today = dateISO();
  const allowed = id => admin || portal.permissions.includes(id);
  const leads = records.filter(r => r.section === 'leads');
  const visits = portal.rows.filter(r => r.section === 'visits');
  const activeSales = data.assignments.filter(s => !['Cancelled','Rejected'].includes(s.status));
  // Only money already paid to this partner; the server sends nothing about what is still due.
  const received = data.payments.filter(p => within(p.date)).sort((a,b) => String(b.date).localeCompare(String(a.date)));
  const customerOf = p => data.assignments.find(s => s.id === p.assignmentId)?.customer || '—';
  const plotOf = p => [p.project, p.plotNumber && 'Plot ' + p.plotNumber].filter(Boolean).join(' / ');
  const liveCustomers = portal.customers.filter(c => c.status !== 'Cancelled');
  const report = (title, columns, rows) => ({ title, columns, rows });
  const summaryCards = [
    ['Total leads', leads.length, 'leads'], ['Active leads', leads.filter(l => !['Converted','Lost'].includes(l.status)).length, 'leads'],
    ['My customers', new Set(liveCustomers.map(c => c.id)).size, 'customers'], ['Follow-ups today', portal.rows.filter(r => r.section === 'leads' && r.due?.slice(0,10) === today && !['Converted','Lost'].includes(r.status)).length, 'followups'],
    ['Upcoming site visits', visits.filter(v => ['Upcoming','Rescheduled'].includes(v.status) && v.due?.slice(0,10) >= today).length, 'visits'],
    ['Plots sold', sales.filter(s => s.saleStatus === 'Sold').length, 'sales'], ['Area sold (sq ft)', sales.filter(s => s.saleStatus === 'Sold').reduce((n,s) => n + (Number(s.area) || 0),0).toLocaleString('en-IN'), 'sales'],
    ['Total booking amount', money(liveCustomers.filter(c => within(c.bookingDate)).reduce((n,c) => n + Math.round(Number(c.bookingAmount || 0)*100),0)), 'sales'], ['Business generated', money(sum(sales,'net')), 'sales'], ['Customer collections', money(sum(sales,'received')), 'emi'],
    ['Payments received by you', money(sum(received,'amount')), allowed('wallet') ? 'wallet' : 'earnings'],
    ['Team members', Math.max(0,portal.team.length - 1), 'team'], ['Team business', money(sum(portal.teamBusiness.filter(s => within(s.date)),'total')), 'team'], ['Incentives received', money(sum(records.filter(r => r.section === 'targets' && r.status === 'Paid'), 'incentive')), 'targets']
  ].filter(([, , id]) => allowed(id));
  const tools = <div className="pb-toolbar"><label className="pb-search"><FiSearch /><input aria-label="Search records" placeholder="Search records…" value={search} onChange={e => setSearch(e.target.value)} /></label><label className="pb-period"><FiFilter /><select aria-label="Date period" value={period} onChange={e => setPeriod(e.target.value)}>{[['all','All time'],['today','Today'],['week','This week'],['month','This month'],['year','This year'],['custom','Custom dates']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label>{period === 'custom' && <><input type="date" aria-label="Start date" value={from} onChange={e => setFrom(e.target.value)} /><input type="date" aria-label="End date" min={from} value={to} onChange={e => setTo(e.target.value)} /></>}<Button onClick={() => load().catch(e => setError(e.message))}><FiRefreshCw />Refresh</Button></div>;
  const exportButtons = r => <div className="action-row"><Button onClick={() => exportSalesExcel(r)}><FiDownload />Excel</Button><Button onClick={() => exportSalesPdf(r, 'partner-statement.pdf').catch(e => notify(e.message, 'error'))}>PDF</Button></div>;
  let content;
  if (admin) content = <AdminControls data={data} busy={busy} save={save} search={search} download={download} />;
  else if (section === 'overview') {
    const grouped = key => [...new Set(sales.map(s => s[key]))].filter(Boolean).map(label => ({ label, value: sum(sales.filter(s => s[key] === label), 'net') }));
    const months = [...new Set(sales.map(s => (s.soldDate || s.bookedDate || '').slice(0,7)))].filter(Boolean).sort();
    content = <><div className="pb-welcome"><div><span className="pb-kicker">YOUR BUSINESS AT A GLANCE</span><h2>Welcome back, {portal.profile?.name?.split(' ')[0]}.</h2><p>Every conversation is the beginning of a new opportunity.</p></div><span className="pb-date"><FiCalendar />{new Intl.DateTimeFormat('en-IN',{ dateStyle:'long', timeZone:'Asia/Kolkata' }).format(new Date())}</span></div><div className="pb-stats">{summaryCards.map(([label,value,id], i) => <button key={label} className={'pb-stat ' + (i === 0 ? 'featured' : '')} {...nav(id)}><span>{label}<FiArrowUpRight /></span><strong>{value}</strong><small>View {labels[id].toLowerCase()}</small></button>)}</div><div className="pb-two">{allowed('team') && <Bars title="Direct versus team business" values={[{ label:'Direct sales',value:sum(sales.filter(s => s.saleStatus === 'Sold'),'net') },{ label:'Team sales',value:sum(portal.teamBusiness.filter(s => within(s.date)),'total') }]} />}{allowed('sales') && <><Bars title="Monthly sales performance" values={months.map(m => ({ label:showMonth(m), value:sum(sales.filter(s => (s.soldDate || s.bookedDate || '').startsWith(m)), 'net') }))} /><Bars title="Project-wise business" values={grouped('project')} /></>}{(allowed('earnings') || allowed('wallet')) && <Bars title="Payments received by month" values={[...new Set(received.map(p => p.date?.slice(0,7)))].filter(Boolean).sort().map(m => ({ label:showMonth(m),value:sum(received.filter(p => p.date?.startsWith(m)),'amount') }))} />}{allowed('leads') && <Bars title="Lead conversion" format={v => String(v)} values={config.forms.leads.statuses.map(label => ({ label, value:leads.filter(l => l.status === label).length })).filter(v => v.value)} />}</div><Panel title="Today's motivation"><p className="pb-quote">{data.motivation?.quote || data.motivation?.text || 'A referral is earned by how you treat people after the sale.'}</p></Panel><Panel title="My tasks"><Table columns={['Task','Details','Due','Status','Action']} rows={data.tasks || []} search={search} render={r => [r.title,r.details,date(r.due),<Badge>{r.status}</Badge>,<Button disabled={busy || viewOnly} onClick={() => save({ action:'task-status', id:r.id, status:r.status === 'Done' ? 'Pending' : 'Done' }).catch(e => notify(e.message,'error'))}>{r.status === 'Done' ? 'Reopen' : 'Mark done'}</Button>]} /></Panel></>;
  } else if (section === 'projects') {
    const inventory = portal.inventory.filter(p => p.entity === 'plot' && (!project || p.project === project) && (!plotStatus || p.status === plotStatus) && JSON.stringify(p).toLowerCase().includes(search.toLowerCase()));
    content = <><Panel title="Assigned projects"><div className="pb-projects">{portal.inventory.filter(p => p.entity === 'project').map(p => <button className={'pb-project ' + (project === p.name ? 'selected' : '')} key={p.id} onClick={() => setProject(project === p.name ? '' : p.name)}><span className="pb-kicker">JIGYASA REAL ESTATE</span><h3>{p.name}</h3><p>{p.location || 'Location details pending'}</p>{p.rera && <small>RERA: {p.rera}</small>}{p.amenities && <p>{String(p.amenities)}</p>}<span>Explore inventory <FiArrowUpRight /></span></button>)}</div>{!portal.inventory.length && <Empty>Your administrator has not assigned a project yet.</Empty>}</Panel><Panel title="Live plot inventory" extra={<select aria-label="Plot status" value={plotStatus} onChange={e => setPlotStatus(e.target.value)}><option value="">All statuses</option>{plotCardStatuses.map(s => <option key={s}>{s}</option>)}</select>}><PlotLegend /><div className="pb-plots">{[...inventory].sort((a,b) => a.project.localeCompare(b.project) || String(a.block || '').localeCompare(String(b.block || '')) || byPlotNumber(a,b)).map(p => <PlotCard key={p.id} project={p.project} block={p.block} number={p.number} area={p.area} status={p.status} plot={p} onClick={() => setDetail(plotSummary(p))} />)}</div>{!inventory.length && <Empty />}</Panel></>;
  } else if (section === 'customers' || section === 'emi') {
    content = <Panel title={labels[section]}><Table search={search} columns={['Customer / ID','Property','Value','Paid','Remaining','Status']} rows={portal.customers} onOpen={setDetail} render={c => [<><strong>{c.name}</strong><small>{c.id}<br />{c.contact}</small></>,[c.project,c.block,c.plot].filter(Boolean).join(' / '),money(c.total),money(c.received),money(c.remaining),<Badge>{c.status}</Badge>]} /></Panel>;
  } else if (section === 'sales') {
    const rows = data.assignments.filter(s => s.status !== 'Rejected' && within(s.soldDate || s.bookedDate || s.createdAt));
    const isCancelled = s => s.status === 'Cancelled' || s.saleStatus === 'Cancelled';
    const place = s => [s.project, s.block, s.plotNumber].filter(Boolean).join(' / ');
    const columns = ['Customer','Project / block / plot','Sale value (₹)','Collected (₹)','Balance (₹)','Status'];
    content = <Panel title={labels[section]} extra={exportButtons(report(labels[section],columns,rows.map(s => [s.customer,place(s),(s.total ?? s.net)/100,isCancelled(s) ? '' : s.received/100,isCancelled(s) ? '' : s.outstanding/100,isCancelled(s) ? 'Cancelled' : s.saleStatus])))}><Table columns={columns} rows={rows} search={search} render={s => [s.customer,place(s),money(s.total ?? s.net),isCancelled(s) ? '—' : money(s.received),isCancelled(s) ? '—' : money(s.outstanding),<Badge>{isCancelled(s) ? 'Cancelled' : s.saleStatus}</Badge>]} /></Panel>;
  } else if (section === 'earnings') {
    // One line for each plot sale that this partner has been paid for.
    const rows = [...new Set(received.map(p => p.assignmentId))].map(id => { const list = received.filter(p => p.assignmentId === id); return { id, customer:customerOf(list[0]), plot:plotOf(list[0]), count:list.filter(p => p.amount > 0).length, last:list[0].date, amount:sum(list,'amount') }; });
    const columns = ['Customer','Plot sold','Payments','Last payment','Received by you (₹)'];
    content = <><div className="pb-stats"><div className="pb-stat"><span>Total received by you</span><strong>{money(sum(received,'amount'))}</strong></div><div className="pb-stat"><span>Plot sales paid for</span><strong>{rows.filter(r => r.amount > 0).length}</strong></div></div><Panel title="Commission received for your plot sales" extra={exportButtons(report('Commission received',columns,rows.map(r => [r.customer,r.plot,r.count,r.last,r.amount/100])))}>{rows.length ? <Table columns={columns} rows={rows} search={search} render={r => [r.customer,r.plot,r.count,date(r.last),money(r.amount)]} /> : <Empty>No commission has been paid to you in this period. Payments appear here as soon as the administrator records them.</Empty>}</Panel></>;
  } else if (section === 'wallet') {
    const columns = ['Date','Customer','Plot sold','Payment mode','Reference','Amount (₹)','Status'];
    const kind = p => p.amount < 0 ? 'Reversed' : 'Paid';
    content = <><div className="pb-stats"><div className="pb-stat"><span>Total received by you</span><strong>{money(sum(received,'amount'))}</strong></div><div className="pb-stat"><span>Last payment</span><strong>{date(received.find(p => p.amount > 0)?.date)}</strong></div></div><Panel title="Payments received by you" extra={exportButtons(report('Payments received',columns,received.map(p => [p.date,customerOf(p),plotOf(p),p.method,p.reference || '',p.amount/100,kind(p)])))}>{received.length ? <Table search={search} rows={received} columns={columns} render={p => [date(p.date),customerOf(p),plotOf(p),p.method,p.reference || '—',money(p.amount),<Badge>{kind(p)}</Badge>]} /> : <Empty>No payment has been made to you in this period. Payments appear here as soon as the administrator records them.</Empty>}</Panel></>;
  } else if (section === 'team') {
    const children = parent => portal.team.filter(a => a.sponsorId === parent);
    const tree = (a, seen = new Set()) => seen.has(a.id) ? null : <li key={a.id}><details open><summary><FiUsers /><strong>{a.name}</strong><span>{a.id} · {a.designation}</span><Badge>{a.active ? 'Active' : 'Inactive'}</Badge></summary><small>Joined {date(a.joined)}</small>{children(a.id).length > 0 && <ul>{children(a.id).map(c => tree(c,new Set([...seen,a.id])))}</ul>}</details></li>;
    content = <Panel title="My referral network"><p>Sponsor: {portal.manager?.name || 'Assigned directly to administration'}</p><ul className="pb-tree">{portal.team.filter(a => a.id === portal.profile?.id).map(a => tree(a))}</ul></Panel>;
  } else if (section === 'targets') {
    content = <Panel title="Targets & incentives">{records.filter(r => r.section === 'targets').map(r => { const achieved = sum(activeSales.filter(s => s.saleStatus === 'Sold' && s.soldDate?.startsWith(r.period)),'net'); const progress = r.amount > 0 ? achieved/r.amount * 100 : 0; return <article key={r.id} className="pb-target"><div><h3>{r.name} · {showMonth(r.period)}</h3><Badge>{r.status}</Badge></div><strong>{money(achieved)} / {money(r.amount)}</strong><progress max="100" value={Math.min(100,progress)} /><p>{progress.toFixed(1)}% achieved · Remaining {money(Math.max(0,r.amount-achieved))}</p><p>Potential incentive: {money(r.incentive)} · {r.notes}</p></article>; })}{!records.some(r => r.section === 'targets') && <Empty>No targets have been assigned yet.</Empty>}</Panel>;
  } else if (section === 'profile') {
    const p = portal.profile;
    content = <Panel title="My partner profile"><div className="pb-profile-heading"><div className="avatar">{p.photograph ? <img src={p.photograph} alt={p.name} style={{ width:'100%',height:'100%',objectFit:'cover',borderRadius:'50%' }} /> : p.name?.split(' ').map(n => n[0]).slice(0,2).join('')}</div><div><h2>{p.name}</h2><p>{p.designation} · {p.id}</p><Badge>{p.active ? 'Active' : 'Inactive'}</Badge></div></div>{!viewOnly && <PhotoUpload save={save} busy={busy} notify={notify} />}<dl className="pb-details">{Object.entries({ 'Partner ID':p.id,'Login ID':p.username,'Mobile':p.mobile,'Email':p.email,'Address':p.address,'Joining date':p.joined && date(p.joined),'Level':p.level,'Sponsor':portal.manager?.name,'KYC':p.kyc,'Assigned projects':p.projects.join(', '),'Bank':p.bankName,'Account holder':p.holder,'Account number':p.bankNumber,'IFSC':p.ifsc }).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl><p>Contact your administrator to update verified profile and banking details.</p>{!viewOnly && <Button data-action="switch" data-module="change-password">Change password</Button>}</Panel>;
  } else {
    const actualSection = section === 'followups' ? 'leads' : section;
    const def = config.forms[actualSection];
    const list = (section === 'followups' ? portal.rows.filter(r => r.section === 'leads' && r.due && !['Converted','Lost'].includes(r.status) && within(r.due)) : records.filter(r => r.section === section)).filter(r => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));
    const hasActions = list.some(r => r.fileName) || !viewOnly && (['leads','visits'].includes(actualSection) || section === 'notifications' && list.some(r => !portal.read.includes(r.id)));
    const canAdd = !viewOnly && def && !def.adminOnly && section !== 'followups';
    content = <>{section === 'support' && <Panel title="Your reporting manager"><p>{portal.manager ? `${portal.manager.name} · ${portal.manager.mobile || ''} · ${portal.manager.email || ''}` : 'Raise a support ticket below to contact administration.'}</p></Panel>}<Panel title={labels[section]} extra={<div className="action-row">{['visits','followups'].includes(section) && <Button onClick={() => setCalendar(!calendar)}><FiCalendar />{calendar ? 'List view' : 'Calendar view'}</Button>}{canAdd && <button className="btn btn-gold btn-small" onClick={() => setEditor({ section:actualSection })}><FiPlus />{section === 'bookings' ? 'Request booking' : 'Add new'}</button>}</div>}>
      {section === 'bookings' && <p>Submit a booking request at the saved plot price. Your request goes to the administrator at once, who checks it and books the plot. The status here changes to Registered when it is done.</p>}
      {calendar && ['visits','followups'].includes(section) ? <><input type="month" aria-label="Calendar month" value={month} onChange={e => setMonth(e.target.value || dateISO().slice(0,7))} /><div className="pb-calendar">{Array.from({ length:new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate() },(_,i) => { const day = `${month}-${String(i+1).padStart(2,'0')}`; return <div key={day} className={day === today ? 'today' : ''}><strong>{i+1}</strong><small>{new Intl.DateTimeFormat('en-IN',{ weekday:'short' }).format(new Date(day+'T12:00:00'))}</small>{list.filter(r => r.due?.startsWith(day)).map(r => <button key={r.id} onClick={() => setDetail(r)}>{r.name}<small>{r.due.slice(11)}</small></button>)}</div>; })}</div></> : <Table rows={list} search={search} columns={['Subject / customer','Project / contact','Date / follow-up','Status',...(hasActions ? ['Action'] : [])]} onOpen={setDetail} render={r => [<strong>{r.name}</strong>,r.project || r.mobile || r.category || 'Announcement',date(r.due || r.createdAt),<Badge>{r.status}</Badge>,...(!hasActions ? [] : [<div className="action-row">{!viewOnly && ['leads','visits'].includes(actualSection) && <Button onClick={() => setEditor({ section:actualSection, initial:r })}>Edit</Button>}{r.fileName && <Button onClick={() => download(r)}><FiDownload />Download</Button>}{!viewOnly && section === 'notifications' && !portal.read.includes(r.id) && <Button disabled={busy} onClick={() => save({ action:'portal-read',id:r.id }).catch(e => notify(e.message,'error'))}>Mark read</Button>}</div>])]} />}
    </Panel></>;
  }
  return <div className="pb-portal">{error && <p className="pb-error" role="alert">{error}</p>}<div className="pb-topline"><span className="pb-kicker">{admin ? 'ADMINISTRATION' : `${portal.profile?.id} · PARTNER BUSINESS PORTAL`}</span>{allowed('notifications') && !admin && <Button {...nav('notifications')}><FiBell />{portal.rows.filter(r => r.section === 'notifications' && !portal.read.includes(r.id)).length} unread</Button>}</div>{tools}{content}
    {editor && <Editor {...editor} portal={portal} admin={admin} busy={busy} save={save} close={() => setEditor(null)} />}
    {detail && <div className="pb-modal-backdrop"><section className="pb-modal" role="dialog" aria-modal="true" aria-label="Record details"><div className="panel-head"><h2>{detail.name || detail.customer || `Plot ${detail.number || ''}`}</h2><Button aria-label="Close details" onClick={() => setDetail(null)}><FiX /></Button></div><dl className="pb-details">{Object.entries(detail).filter(([k,v]) => !internalFields.test(k) && v != null && v !== '' && typeof v !== 'object').map(([k,v]) => <div key={k}><dt>{k.replace(/([A-Z])/g,' $1')}</dt><dd>{['budget','bookingAmount','discount','price','net','total','received','remaining','outstanding','earned','paid','pending','payable','refund'].includes(k) && typeof v === 'number' ? money(v) : k === 'rate' && typeof v === 'number' ? `${v/100}%` : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : /^\d{4}-\d\d-\d\d/.test(v) ? date(v) : String(v)}</dd></div>)}</dl>{detail.history && <Panel title="Lead history">{detail.history.map((h,i) => <p key={i}>{date(h.at)} · {h.status}<br />{h.notes}</p>)}</Panel>}{detail.payments && <Panel title="Verified payment history"><Table columns={['Receipt','Date','Amount','Mode','Reference']} rows={detail.payments} render={p => [p.receiptNo,date(p.date),money(Math.round(p.amount*100)),p.mode,p.reference]} /></Panel>}{detail.emiMonths && <Panel title="Installment schedule"><EmiDetails customer={detail} today={today} /></Panel>}{detail.fileName && <Button onClick={() => download(detail)}>Download document</Button>}</section></div>}
  </div>;
}

function EmiDetails({ customer, today }) {
  const plan = emiSchedule({ basicPrice:customer.total/100, bookingAmount:customer.bookingAmount, bookingDate:customer.bookingDate, emiMonths:customer.emiMonths });
  let available = Math.max(0,customer.received - Math.round(Number(customer.bookingAmount)*100));
  const rows = (plan?.rows || []).map(r => { const due = Math.round(r.amount*100), applied = Math.min(available,due); available -= applied; return { ...r, applied, remaining:due-applied, status:applied >= due ? 'Paid' : r.due < today ? 'Overdue' : 'Upcoming' }; });
  return <><p>Verified collections are allocated to installments in due-date order.</p><Table rows={rows} columns={['Installment','Due','Amount','Paid','Remaining','Status']} render={r => [r.number,r.due,money(Math.round(r.amount*100)),money(r.applied),money(r.remaining),<Badge>{r.status}</Badge>]} /></>;
}

function PhotoUpload({ save, busy, notify }) {
  async function submit(event) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get('photo');
    if (!file?.size || file.size > 2097152) return notify('Choose a JPG or PNG smaller than 2 MB.', 'error');
    try {
      const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = reject; reader.readAsDataURL(file); });
      await save({ action:'portal-photo', file:{ name:file.name, type:file.type, data } });
    } catch (e) { notify(e.message,'error'); }
  }
  return <form onSubmit={submit} className="action-row"><label>Profile photograph <input name="photo" type="file" accept="image/jpeg,image/png" required /></label><button className="btn btn-outline btn-small" disabled={busy}>Update photograph</button></form>;
}
