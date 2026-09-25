// store.js over an injected storage (plan §8 M4). Pure logic, so node --test can drive the whole
// thing: a Map shim here, and a shim whose setItem throws for the quota case.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryStorage, DEFAULT_SETTINGS, DOC_KEY, INDEX_KEY, SETTINGS_KEY } from '../site/src/store.js';

/** A store on a fresh shim, with a clock we move by hand and predictable ids. */
function fresh(overrides = {}) {
  const storage = overrides.storage || memoryStorage();
  let t = 1_790_290_000_000;
  let n = 0;
  const store = createStore(storage, {
    now: () => t,
    makeId: () => `id-${++n}`,
    ...overrides.opts,
  });
  return { store, storage, tick: (ms = 1000) => { t += ms; }, at: () => t };
}

test('createDoc stores a document, indexes it and makes it current', () => {
  const { store, storage } = fresh();
  const doc = store.createDoc({ text: 'The kettle has gone cold' });

  assert.equal(doc.id, 'id-1');
  assert.equal(doc.title, 'The kettle has gone cold', 'the title comes from the first line');
  assert.equal(doc.titleAuto, true);
  assert.equal(doc.text, 'The kettle has gone cold');
  assert.equal(doc.created, doc.updated);

  assert.deepEqual(store.getDoc(doc.id), doc, 'the document round-trips through storage');
  assert.equal(store.getCurrentId(), doc.id);
  assert.deepEqual(store.listDocs(), [{ id: 'id-1', title: 'The kettle has gone cold', updated: doc.updated, words: 5 }]);
  assert.ok(storage.getItem(DOC_KEY('id-1')), 'the document key is prefixed');
  assert.ok(storage.getItem(INDEX_KEY), 'the index key is prefixed');
});

test('createDoc with no text is an untitled sheet, and a given title is not automatic', () => {
  const { store } = fresh();
  assert.equal(store.createDoc().title, 'Untitled sheet');
  const named = store.createDoc({ title: 'Harbour Street', text: 'anything at all' });
  assert.equal(named.titleAuto, false);
  assert.equal(named.title, 'Harbour Street');
});

test('listDocs is most recently written first, and getDoc knows nothing of a stranger', () => {
  const { store, tick } = fresh();
  const a = store.createDoc({ text: 'first' });
  tick();
  const b = store.createDoc({ text: 'second' });
  tick();
  const c = store.createDoc({ text: 'third' });

  assert.deepEqual(store.listDocs().map(d => d.id), [c.id, b.id, a.id]);

  tick();
  store.saveDoc(a);                      // writing to an old sheet brings it to the top
  assert.deepEqual(store.listDocs().map(d => d.id), [a.id, c.id, b.id]);
  assert.equal(store.getDoc('nobody'), null);
  assert.equal(store.getDoc(null), null);
});

test('saveDoc stamps updated, caches the word count and follows the text while the title is auto', () => {
  const { store, tick } = fresh();
  const doc = store.createDoc({ text: 'The kettle' });
  const first = doc.updated;

  tick(5000);
  doc.text = 'The kettle has gone cold twice tonight';
  assert.deepEqual(store.saveDoc(doc), { ok: true });

  assert.equal(doc.updated, first + 5000);
  assert.equal(doc.title, 'The kettle has gone cold twice tonight');
  assert.deepEqual(store.listDocs()[0], { id: doc.id, title: doc.title, updated: doc.updated, words: 7 });
});

test('a title that was typed by hand stops following the text', () => {
  const { store, tick } = fresh();
  const doc = store.createDoc({ text: 'The kettle' });

  const renamed = store.renameDoc(doc.id, '  Harbour Street  ');
  assert.equal(renamed.title, 'Harbour Street', 'the title is trimmed');
  assert.equal(renamed.titleAuto, false);

  tick();
  doc.text = 'The kettle has gone cold';
  doc.title = renamed.title;                 // main.js keeps its in-memory doc in step
  doc.titleAuto = renamed.titleAuto;
  store.saveDoc(doc);
  assert.equal(store.getDoc(doc.id).title, 'Harbour Street');
  assert.equal(store.renameDoc('nobody', 'x'), null);
  assert.equal(store.renameDoc(doc.id, '   ').title, 'Untitled sheet', 'an empty name falls back');
});

test('deleteDoc of the current sheet falls back to the most recent one left', () => {
  const { store, tick } = fresh();
  const a = store.createDoc({ text: 'a' });
  tick();
  const b = store.createDoc({ text: 'b' });
  tick();
  const c = store.createDoc({ text: 'c' });
  store.setCurrentId(c.id);

  assert.equal(store.deleteDoc(c.id), b.id, 'the newest sheet left becomes current');
  assert.equal(store.getDoc(c.id), null);
  assert.deepEqual(store.listDocs().map(d => d.id), [b.id, a.id]);

  assert.equal(store.deleteDoc(b.id), a.id);
  assert.equal(store.deleteDoc(a.id), null, 'no sheets left, no current sheet');
  assert.deepEqual(store.listDocs(), []);
});

test('deleting a sheet that is not current leaves the current one alone', () => {
  const { store, tick } = fresh();
  const a = store.createDoc({ text: 'a' });
  tick();
  const b = store.createDoc({ text: 'b' });

  assert.equal(store.deleteDoc(a.id), b.id);
  assert.equal(store.getCurrentId(), b.id);
});

test('a full storage is reported, never thrown', () => {
  const full = memoryStorage();
  const boom = () => { throw new DOMException('the bucket is full', 'QuotaExceededError'); };
  const { store, tick } = fresh({ storage: { ...full, setItem: boom } });

  const doc = { id: 'id-1', title: 'x', titleAuto: true, text: 'x', created: 1, updated: 1 };
  assert.deepEqual(store.saveDoc(doc), { ok: false, error: 'quota' });
  assert.deepEqual(store.createDoc({ text: 'x' }).id, 'id-1', 'a create still hands back the doc');
  assert.equal(store.getDoc('id-1'), null, 'nothing was written');

  const other = fresh({ storage: { ...memoryStorage(), setItem: () => { throw new Error('nope'); } } });
  assert.deepEqual(other.store.saveDoc(doc), { ok: false, error: 'unknown' });
  assert.deepEqual(other.store.saveDoc(null), { ok: false, error: 'unknown' });
  tick();
});

test('settings start at the documented defaults and merge partial writes', () => {
  const { store, storage } = fresh();
  assert.deepEqual(store.getSettings(), DEFAULT_SETTINGS);
  assert.equal(store.getSettings().machine, 'halcyon', 'the default machine is the Halcyon');
  assert.equal(store.getSettings().desk, 'walnut', 'the default desk is the walnut');

  assert.deepEqual(store.saveSettings({ sound: false }), { ...DEFAULT_SETTINGS, sound: false });
  assert.equal(store.getSettings().sound, false);
  assert.equal(store.getSettings().volume, 0.7, 'an untouched setting keeps its default');
  assert.equal(store.getSettings().machine, 'halcyon', 'picking one thing keeps the machine pick');

  const next = store.saveSettings({ volume: 0.2, seenDemo: true });
  assert.deepEqual(next, { ...DEFAULT_SETTINGS, sound: false, volume: 0.2, seenDemo: true });
  assert.equal(JSON.parse(storage.getItem(SETTINGS_KEY)).volume, 0.2);

  // the two picker choices are independent and both stick (art study §5.3)
  store.saveSettings({ machine: 'orbit' });
  store.saveSettings({ desk: 'teak' });
  assert.equal(store.getSettings().machine, 'orbit');
  assert.equal(store.getSettings().desk, 'teak');

  // a settings blob written before the pickers existed keeps the defaults for both
  storage.setItem(SETTINGS_KEY, JSON.stringify({ sound: true, volume: 0.7, bell: true, motion: 'system', seenDemo: false }));
  assert.equal(store.getSettings().machine, 'halcyon');
  assert.equal(store.getSettings().desk, 'walnut');

  // a corrupt settings blob falls back to the defaults rather than throwing
  storage.setItem(SETTINGS_KEY, '{not json');
  assert.deepEqual(store.getSettings(), DEFAULT_SETTINGS);
});

test('exportAll carries every full document, and importAll never overwrites an id', () => {
  const { store } = fresh();
  const a = store.createDoc({ text: 'first sheet' });
  const backup = store.exportAll();
  assert.equal(backup.app, 'halcyon');
  assert.equal(backup.version, 1);
  assert.match(backup.exported, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(backup.docs, [a]);

  assert.throws(() => store.importAll({ app: 'something-else' }), /Not a Halcyon backup/);
  assert.throws(() => store.importAll({ app: 'halcyon', version: 2, docs: [] }), /Not a Halcyon backup/);
  assert.throws(() => store.importAll(null), /Not a Halcyon backup/);

  const { added } = store.importAll(backup);          // id-1 is taken, so the copy gets a new one
  assert.equal(added, 1);
  assert.equal(store.getDoc('id-1').text, 'first sheet');
  assert.equal(store.listDocs().length, 2);
  const copy = store.listDocs().find(d => d.id !== 'id-1');
  assert.equal(store.getDoc(copy.id).text, 'first sheet');
});

test('with no makeId the ids still come out distinct', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const ids = new Set([store.createDoc({ text: 'a' }).id, store.createDoc({ text: 'b' }).id]);
  assert.equal(ids.size, 2);
  assert.ok([...ids].every(id => typeof id === 'string' && id.length >= 8));
});

test('the memory shim behaves like Storage for the calls the store makes', () => {
  const m = memoryStorage();
  assert.equal(m.getItem('nope'), null);
  m.setItem('a', 1);
  assert.equal(m.getItem('a'), '1', 'values are strings, as in localStorage');
  assert.equal(m.length, 1);
  assert.equal(m.key(0), 'a');
  m.removeItem('a');
  assert.equal(m.length, 0);
  m.setItem('b', '2');
  m.clear();
  assert.equal(m.length, 0);
});

test('a new document has a colours array filled with the default', () => {
  const { store } = fresh();
  const doc = store.createDoc({ text: 'Hello' });
  assert.deepEqual(doc.colours, ['black', 'black', 'black', 'black', 'black']);
  const back = store.getDoc(doc.id);
  assert.deepEqual(back.colours, doc.colours);
});

test('colours round-trip through save and reload with mixed ink', () => {
  const { store } = fresh();
  const doc = store.createDoc({ text: 'AB' });
  doc.colours = ['red', 'black'];
  store.saveDoc(doc);
  const back = store.getDoc(doc.id);
  assert.deepEqual(back.colours, ['red', 'black']);
  assert.equal(back.text, 'AB');
});

test('a document saved before the ribbon feature gets black for every character', () => {
  const storage = memoryStorage();
  // Simulate an old doc without colours
  storage.setItem('halcyon:v1:doc:old', JSON.stringify({ id: 'old', text: 'Hi', title: 'Old', titleAuto: true, created: 1, updated: 1 }));
  storage.setItem('halcyon:v1:index', JSON.stringify({ docs: [{ id: 'old', title: 'Old', updated: 1, words: 1 }], currentId: 'old' }));
  const store = createStore(storage);
  const doc = store.getDoc('old');
  assert.deepEqual(doc.colours, ['black', 'black']);
});

test('settings default the ribbon to black and remember a change', () => {
  const { store } = fresh();
  assert.equal(store.getSettings().ribbon, 'black');
  store.saveSettings({ ribbon: 'red' });
  assert.equal(store.getSettings().ribbon, 'red');
});
