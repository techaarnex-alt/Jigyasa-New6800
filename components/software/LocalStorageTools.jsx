import { useState } from 'react';
import { storageMode } from '../../features/local-storage/transport.js';
import { api } from './session.js';
import { state } from './state.js';

export function LocalStorageTools() {
  const [busy,setBusy] = useState(false), [error,setError] = useState(''), [restore,setRestore] = useState(null);
  if (storageMode !== 'local') return null;
  const admin = /admin/i.test(state.user?.role || '');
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
      if (backup.format !== 'jigyasa-browser-backup' || backup.version !== 1 || !Array.isArray(backup.database?.records) || !Array.isArray(backup.database?.users)) throw new Error('Choose a Jigyasa browser backup file.');
      setRestore({ name:file.name,backup });
    } catch (e) { setError(e.message); }
  }
  async function restoreBackup() {
    setBusy(true); setError('');
    try {
      await api('/api/storage/import',{ method:'POST',body:JSON.stringify(restore.backup) });
      localStorage.removeItem('jigyasa-session');
      window.location.reload();
    } catch (e) { setError(e.message); setBusy(false); }
  }
  return <aside className="local-storage-banner" aria-label="Browser storage">
    <div><strong>Saved in this browser</strong><span>Records and documents stay on this device and website address. Other browsers have separate data.</span></div>
    {admin && <details><summary>Backup & restore</summary><div className="local-storage-actions"><p>Export a backup to transfer or recover all accounts, records, and documents. Keep the backup private. In browser mode, use your sign-in password to unlock amount edits.</p><button className="btn btn-outline btn-small" type="button" disabled={busy} onClick={exportBackup}>Download full backup</button><label className="local-backup-input">Select backup to restore<input type="file" accept="application/json,.json" disabled={busy} onChange={selectBackup} /></label>{restore && <div role="status"><p><strong>{restore.name}</strong> · {restore.backup.database.records.length} records · {restore.backup.database.users.length} accounts. Restoring replaces this browser's current workspace and signs everyone out. Sign in using an account from the backup.</p><button type="button" className="btn btn-gold btn-small" disabled={busy} onClick={restoreBackup}>{busy ? 'Restoring…' : 'Replace browser data with this backup'}</button><button type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => setRestore(null)}>Cancel</button></div>}{error && <p className="login-error" role="alert">{error}</p>}</div></details>}
  </aside>;
}
