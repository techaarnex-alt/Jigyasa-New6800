import { useEffect, useState } from 'react';
import { browserDatabase } from '../../features/local-storage/database.js';
import { storageMode } from '../../features/local-storage/transport.js';
import { api } from './session.js';
import { state } from './state.js';
import { StaffLayout } from './Layout.jsx';

const movedKey = 'jigyasa-browser-data-moved';
const formats = ['jigyasa-browser-backup','jigyasa-server-backup'];

// The last item of the administrator's menu.
export function BackupPage() {
  const [busy,setBusy] = useState(false), [error,setError] = useState(''), [restore,setRestore] = useState(null), [old,setOld] = useState(null);
  const shared = storageMode === 'server';
  // Before the shared server, the software saved in this browser only. Offer to bring that data along.
  useEffect(() => {
    if (!shared || localStorage.getItem(movedKey)) return;
    browserDatabase.load().then(database => { if (database?.users?.length && database.records?.length) setOld(database); },() => {});
  },[shared]);
  async function exportBackup() {
    setBusy(true); setError('');
    try {
      const backup = await api('/api/storage/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)],{ type:'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'jigyasa-backup-' + new Date().toISOString().slice(0,10) + '.json'; anchor.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function selectBackup(event) {
    setError(''); setRestore(null);
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 100000000) { setError('Choose a backup smaller than 100 MB.'); return; }
    try {
      const backup = JSON.parse(await file.text());
      if (!formats.includes(backup.format) || backup.version !== 1 || !Array.isArray(backup.database?.records) || !Array.isArray(backup.database?.users)) throw new Error('Choose a Jigyasa backup file.');
      if (!shared && backup.format !== formats[0]) throw new Error('This backup is from the shared server. Restore it on the server, not in browser storage.');
      setRestore({ name:file.name,backup });
    } catch (e) { setError(e.message); }
  }
  function moveOldData() {
    setError('');
    setRestore({ name:'Data saved in this browser',old:true,backup:{ format:formats[0],version:1,database:{ ...old,activity:old.activity || [],localSessions:{} } } });
  }
  async function restoreBackup() {
    setBusy(true); setError('');
    try {
      await api('/api/storage/import',{ method:'POST',body:JSON.stringify(restore.backup) });
      if (restore.old) localStorage.setItem(movedKey,'yes');
      localStorage.removeItem('jigyasa-session');
      window.location.reload();
    } catch (e) { setError(e.message); setBusy(false); }
  }
  const confirm = restore && <div className="backup-confirm" role="status"><p><strong>{restore.name}</strong> · {restore.backup.database.records.length} records · {restore.backup.database.users.length} accounts. {shared
    ? `This replaces everything on the server now (${state.records.length} records) for every device, and signs everyone out. A copy of the present data is kept on the server.`
    : "Restoring replaces this browser's current workspace and signs everyone out."} Sign in afterwards using an account from {restore.old ? 'that data' : 'the backup'}.</p><div className="action-row"><button type="button" className="btn btn-gold" disabled={busy} onClick={restoreBackup}>{busy ? 'Please wait…' : shared ? 'Replace the server data' : 'Replace browser data with this backup'}</button><button type="button" className="btn btn-outline" disabled={busy} onClick={() => setRestore(null)}>Cancel</button></div></div>;
  return <StaffLayout>
    <section className="page-head"><div><div className="eyebrow">ADMIN ONLY</div><h1>Backup & Restore</h1><p className="hint">{shared
      ? 'Your data is saved on the server. A change made on one device appears on every other device in a few seconds.'
      : 'Your data is saved in this browser only. Other browsers and devices have separate data.'}</p></div></section>
    {error && <p className="login-error" role="alert">{error}</p>}
    {old && <section className="panel mb-[20px]!"><div className="panel-head"><div><h2>Older data in this browser</h2><div className="hint">{old.records.length} records are saved only in this browser, so other devices cannot see them.</div></div></div><div className="panel-body backup-actions">{restore?.old ? confirm : <div className="action-row"><button type="button" className="btn btn-gold" onClick={moveOldData}>Move it to the server</button><button type="button" className="btn btn-outline" onClick={() => { localStorage.setItem(movedKey,'yes'); setOld(null); }}>Not needed</button></div>}</div></section>}
    <div className="backup-grid">
      <section className="panel"><div className="panel-head"><div><h2>Download a backup</h2><div className="hint">All accounts, records and documents in one file.</div></div></div><div className="panel-body backup-actions"><p>Keep the file private: anyone who has it can read your data.{shared ? '' : ' In browser mode, use your sign-in password to unlock amount edits.'}</p><button className="btn btn-gold" type="button" disabled={busy} onClick={exportBackup}>Download full backup</button></div></section>
      <section className="panel"><div className="panel-head"><div><h2>Restore a backup</h2><div className="hint">Puts back the data from a file downloaded here.</div></div></div><div className="panel-body backup-actions"><label className="plot-field"><span>Backup file</span><input type="file" accept="application/json,.json" disabled={busy} onChange={selectBackup} /></label>{restore && !restore.old && confirm}</div></section>
    </div>
  </StaffLayout>;
}
