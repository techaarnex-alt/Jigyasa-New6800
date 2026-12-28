import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStorageSelector } from '../features/local-storage/selection.js';

function selector(options = {}) {
  let preference = options.preference || '', probes = 0, reads = 0;
  const select = createStorageSelector({
    loadBrowser:async () => { reads++; if (options.browserError) throw new Error('Browser storage failed.'); return options.browser || null; },
    probeServer:async () => { probes++; if (options.serverError) throw new Error('Existing storage could not be checked.'); return options.server || { available:false }; },
    getPreference:() => preference,
    setPreference:value => { preference = value; },
    hasSession:() => Boolean(options.session),
  });
  return { select,get preference() { return preference; },get probes() { return probes; },get reads() { return reads; } };
}

test('existing local ERP administrator is detected instead of starting browser setup',async () => {
  const storage = selector({ server:{ available:true,setupRequired:false } });
  assert.deepEqual(await storage.select(),{ mode:'server',reason:'existing-file' });
  assert.equal(storage.preference,'server');
});

test('existing browser accounts retain their original workspace',async () => {
  const storage = selector({ browser:{ version:1,users:[{ role:'Administrator' }] },server:{ available:true,setupRequired:false } });
  assert.equal((await storage.select()).mode,'local');
});

test('the shared live server is used on every device, even one that kept its own data before',async () => {
  for (const setupRequired of [true,false]) {
    const storage = selector({ preference:'local',browser:{ version:1,users:[{ role:'Administrator' }] },server:{ available:true,shared:true,setupRequired } });
    assert.deepEqual(await storage.select(),{ mode:'server',reason:'shared-server' });
    assert.equal(storage.preference,'server');
  }
});

test('a failed check keeps a browser that has its own data working',async () => {
  const storage = selector({ browser:{ version:1,users:[{ role:'Administrator' }] },serverError:true });
  assert.equal((await storage.select()).mode,'local');
});

test('fresh static installation uses browser storage when no existing account is found',async () => {
  const storage = selector();
  assert.deepEqual(await storage.select(),{ mode:'local',reason:'new-browser' });
});

test('an empty server installation does not require a backend for new browser accounts',async () => {
  const storage = selector({ server:{ available:true,setupRequired:true } });
  assert.equal((await storage.select()).mode,'local');
});

test('saved server source never silently changes to a fresh browser workspace',async () => {
  const storage = selector({ preference:'server' });
  assert.equal((await storage.select()).mode,'server');
  assert.equal(storage.reads,0);
  assert.equal(storage.probes,0);
});

test('existing session with an unavailable workspace blocks initial setup',async () => {
  const storage = selector({ session:true });
  await assert.rejects(storage.select(),/existing login.*workspace is unavailable/i);
  assert.equal(storage.preference,'');
});

test('unavailable server data does not get replaced by initial setup',async () => {
  const storage = selector({ serverError:true });
  await assert.rejects(storage.select(),/Existing storage could not be checked/);
  assert.equal(storage.preference,'');
});

test('browser storage failure can still recover the existing file-based account',async () => {
  const storage = selector({ browserError:true,server:{ available:true,setupRequired:false } });
  assert.equal((await storage.select()).mode,'server');
});

test('saved browser source with missing records and a session reports loss rather than setup',async () => {
  const storage = selector({ preference:'local',session:true });
  await assert.rejects(storage.select(),/no longer contains the workspace/);
  assert.equal(storage.probes,1);
});

test('parallel startup calls resolve once and malformed browser storage is preserved',async () => {
  const storage = selector({ server:{ available:true,setupRequired:false } });
  await Promise.all([storage.select(),storage.select(),storage.select()]);
  assert.equal(storage.probes,1);
  const malformed = selector({ browser:{ users:'invalid' } });
  await assert.rejects(malformed.select(),/not be recognized/);
  assert.equal(malformed.preference,'');
});
