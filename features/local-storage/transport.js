import { browserDatabase } from './database.js';
import { createStorageSelector } from './selection.js';

const configuredMode = import.meta.env?.VITE_ERP_STORAGE || 'auto';
export let storageMode = configuredMode;
export let storageSelectionReason = '';
let service;
const base = (import.meta.env?.VITE_ERP_API_BASE_URL || '').replace(/\/$/, '');
const preferenceKey = 'jigyasa-erp-storage-source';
const selectStorage = createStorageSelector({
  loadBrowser:() => browserDatabase.load(),
  getPreference:() => localStorage.getItem(preferenceKey) || '',
  setPreference:mode => localStorage.setItem(preferenceKey,mode),
  hasSession:() => Boolean(localStorage.getItem('jigyasa-session')),
  async probeServer() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(),5000);
    let response;
    try { response = await fetch(base + '/api/setup-status',{ cache:'no-store',signal:controller.signal }); }
    catch { return { available:false }; }
    finally { clearTimeout(timer); }
    if ([404,405].includes(response.status)) return { available:false };
    if (!response.ok) throw new Error('The existing ERP data source could not be checked. Initial setup has been stopped to protect your existing accounts.');
    if (!response.headers.get('Content-Type')?.includes('application/json')) return { available:false };
    const data = await response.json().catch(() => null);
    if (typeof data?.setupRequired !== 'boolean') throw new Error('The existing ERP returned an invalid storage status. Initial setup has not been started.');
    return { available:true,setupRequired:data.setupRequired,shared:data.shared === true };
  },
});

export async function initializeStorage() {
  if (!['auto','local','server'].includes(configuredMode)) throw new Error('Invalid ERP storage mode. Choose auto, local or server.');
  if (configuredMode === 'auto') {
    const selected = await selectStorage();
    storageMode = selected.mode;
    storageSelectionReason = selected.reason;
  }
  return storageMode;
}

export async function erpFetch(url, options = {}) {
  if (options.signal?.aborted) throw new DOMException('The request was cancelled.', 'AbortError');
  await initializeStorage();
  if (storageMode === 'local') {
    service ||= import('./service.js').then(module => module.localErp);
    const response = await (await service).request(url, options);
    if (options.signal?.aborted) throw new DOMException('The request was cancelled.', 'AbortError');
    return response;
  }
  if (storageMode !== 'server') throw new Error('Invalid ERP storage mode. Choose local or server.');
  return fetch(base + url, options);
}
