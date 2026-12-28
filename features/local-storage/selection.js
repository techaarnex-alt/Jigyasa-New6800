// Decide once at startup. Never treat a failed existing workspace as a new one.
export function createStorageSelector({ loadBrowser, probeServer, getPreference = () => '', setPreference = () => {}, hasSession = () => false }) {
  let selection;
  return function select() {
    selection ||= (async () => {
      const preference = getPreference();
      if (preference === 'server') return { mode:'server',reason:'saved-source' };
      // The live server is the one copy for every device, also in a browser that kept its own data before.
      const shared = await probeServer().catch(error => ({ error }));
      if (shared.shared) {
        setPreference('server');
        return { mode:'server',reason:'shared-server' };
      }
      let browser, browserError;
      try { browser = await loadBrowser(); } catch (error) { browserError = error; }
      if (browser && (!Array.isArray(browser.users) || browser.version !== 1)) throw new Error('The saved browser workspace could not be recognized. Existing data has not been replaced.');
      if (browser?.users.length) {
        setPreference('local');
        return { mode:'local',reason:'existing-browser' };
      }
      // A saved browser source remains explicit, even if another source exists.
      if (preference === 'local') {
        if (browserError) throw browserError;
        if (hasSession()) throw new Error('This browser no longer contains the workspace for your saved login. Restore its backup; no new administrator has been created.');
        return { mode:'local',reason:'saved-source' };
      }
      if (shared.error) throw shared.error;
      const server = shared;
      if (server.available && !server.setupRequired) {
        setPreference('server');
        return { mode:'server',reason:'existing-file' };
      }
      if (hasSession()) throw new Error('An existing login was found, but its workspace is unavailable. Open the original site address or restore its backup. Initial setup has not been started.');
      if (browserError) throw browserError;
      setPreference('local');
      return { mode:'local',reason:'new-browser' };
    })().catch(error => { selection = undefined; throw error; });
    return selection;
  };
}
