const databaseName = 'jigyasa-erp';
const storeName = 'workspace';
const recordKey = 'main';
let connection;

function openDatabase() {
  if (!globalThis.indexedDB) throw new Error('Browser storage is unavailable. Enable site storage to use the ERP.');
  connection ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    request.onerror = () => { connection = undefined; reject(new Error('Could not open browser storage. Check site storage permissions.')); };
    request.onblocked = () => { connection = undefined; reject(new Error('Close other Jigyasa tabs and try opening the storage again.')); };
  });
  return connection;
}

export const browserDatabase = {
  async load() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const request = transaction.objectStore(storeName).get(recordKey);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(new Error('Could not read your saved workspace. No data has been replaced.'));
    });
  },
  async save(value, expectedRevision) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      let conflict = false;
      const current = store.get(recordKey);
      current.onsuccess = () => {
        if (expectedRevision !== undefined && (current.result?.storageRevision || 0) !== expectedRevision) {
          conflict = true;
          transaction.abort();
          return;
        }
        store.put(value, recordKey);
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = transaction.onerror = () => reject(conflict
        ? Object.assign(new Error('Another tab changed this workspace. Refresh and retry; your previous records are unchanged.'), { status:409 })
        : new Error(transaction.error?.name === 'QuotaExceededError'
        ? 'Browser storage is full. Export a backup and free disk space before retrying. Your previous records are unchanged.'
        : 'The changes could not be saved to browser storage. Your previous records are unchanged.'));
    });
  },
};

// Web Locks coordinate the entire read/validate/write operation across tabs.
// IndexedDB transactions make each saved workspace snapshot atomic.
export function withWorkspaceLock(action) {
  return globalThis.navigator?.locks ? navigator.locks.request('jigyasa-erp-workspace', action) : action();
}
