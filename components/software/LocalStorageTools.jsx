import { useEffect, useState } from 'react';
import { browserDatabase } from '../../features/local-storage/database.js';
import { storageMode } from '../../features/local-storage/transport.js';
import { api } from './session.js';
import { state } from './state.js';

const movedKey = 'jigyasa-browser-data-moved';
const formats = ['jigyasa-browser-backup','jigyasa-server-backup'];

export function LocalStorageTools() {
  const [busy,setBusy] = useState(false), [error,setError] = useState(''), [restore,setRestore] = useState(null), [old,setOld] = useState(null);
  const shared = storageMode === 'server';
  const admin = /admin/i.test(state.user?.role || '');
  // Before the shared server, the software saved in this browser only. Offer to bring that data along.
  useEffect(() => {
    if (!shared || !admin || localStorage.getItem(movedKey)) return;
    browserDatabase.load().then(database => { if (database?.users?.length && database.records?.length) setOld(database); },() => {});
  },[shared,admin]);
  if (shared && !admin) return null;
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
  const confirm = restore && <div role="status"><p><strong>{restore.name}</strong> · {restore.backup.database.records.length} records · {restore.backup.database.users.length} accounts. {shared
    ? `This replaces everything on the server now (${state.records.length} records) for every device, and signs everyone out. A copy of the present data is kept on the server.`
    : "Restoring replaces this browser's current workspace and signs everyone out."} Sign in afterwards using an account from {restore.old ? 'that data' : 'the backup'}.</p><button type="button" className="btn btn-gold btn-small" disabled={busy} onClick={restoreBackup}>{busy ? 'Please wait…' : shared ? 'Replace the server data' : 'Replace browser data with this backup'}</button><button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => setRestore(null)}>Cancel</button></div>;
  return <aside className="local-storage-banner" aria-label="Data storage">
    {shared
      ? <div><strong>Shared data</strong><span>Saved on the server. A change made here appears on every device in a few seconds.</span></div>
      : <div><strong>Saved in this browser</strong><span>Records and documents stay on this device and website address. Other browsers have separate data.</span></div>}
    {old && <div className="local-storage-actions" role="note"><p><strong>This browser still has older data of its own: {old.records.length} records.</strong> It is not on the server, so other devices cannot see it.</p>{!restore && <><button type="button" className="btn btn-gold btn-small" onClick={moveOldData}>Move it to the server</button><button type="button" className="btn btn-outline btn-small" onClick={() => { localStorage.setItem(movedKey,'yes'); setOld(null); }}>Not needed</button></>}{restore?.old && confirm}</div>}
    {admin && <details><summary>Backup & restore</summary><div className="local-storage-actions"><p>Export a backup to transfer or recover all accounts, records, and documents. Keep the backup private.{shared ? '' : ' In browser mode, use your sign-in password to unlock amount edits.'}</p><button className="btn btn-outline btn-small" type="button" disabled={busy} onClick={exportBackup}>Download full backup</button><label className="local-backup-input">Select backup to restore<input type="file" accept="application/json,.json" disabled={busy} onChange={selectBackup} /></label>{restore && !restore.old && confirm}</div></details>}
    {error && <p className="login-error" role="alert">{error}</p>}
  </aside>;
}
