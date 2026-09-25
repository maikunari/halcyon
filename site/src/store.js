// Documents, settings and the backup envelope (plan §5.3).
//
// Pure-ish: no window, no document, no localStorage — the storage is injected, so
// tests/store.test.js drives it with a Map-backed shim and main.js hands in localStorage.
// Guardrail 7: every storage access in the app goes through this file, and a failure is
// returned (`{ ok:false, error:'quota' | 'unknown' }`), never thrown.
import { KEY_PREFIX } from './config.js';
import { autoTitle, countWords } from './words.js';
import { DEFAULT_MACHINE } from '../art/machines/index.js';
import { DEFAULT_DESK } from '../art/desks/index.js';
import { DEFAULT_COLOUR } from './config.js';

export const DOC_KEY = id => `${KEY_PREFIX}doc:${id}`;
export const INDEX_KEY = `${KEY_PREFIX}index`;
export const SETTINGS_KEY = `${KEY_PREFIX}settings`;

// `machine` and `desk` are the writer's picks (art study §5.3): the Halcyon on the walnut desk
// until they choose otherwise. Both are just ids; nothing here knows what a manifest is.
export const DEFAULT_SETTINGS = {
  sound: true, volume: 0.7, bell: true, motion: 'system', seenDemo: false,
  machine: DEFAULT_MACHINE, desk: DEFAULT_DESK, ribbon: DEFAULT_COLOUR,
};

export const UNTITLED = 'Untitled sheet';
export const SCRATCH_ID = 'scratch';   // M3's in-memory sheet: never indexed, never saved
export const DEMO_ID = 'demo';         // the first-run performance: never a document (M9)

/** A Map-backed Storage, for tests and for `?selftest=1` (which must not touch the real one). */
export function memoryStorage() {
  const m = new Map();
  return {
    get length() { return m.size; },
    key: i => (m.has([...m.keys()][i]) ? [...m.keys()][i] : null),
    getItem: k => (m.has(String(k)) ? m.get(String(k)) : null),
    setItem: (k, v) => { m.set(String(k), String(v)); },
    removeItem: k => { m.delete(String(k)); },
    clear: () => m.clear(),
  };
}

const isQuota = err => !!err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22);

/**
 * @param {{getItem: Function, setItem: Function, removeItem: Function}} storage
 * @param {{now?: () => number, makeId?: () => string}} [opts]
 */
export function createStore(storage, { now = () => Date.now(), makeId } = {}) {
  const newId = makeId || (() => {
    try { return crypto.randomUUID(); }
    catch { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
  });

  const readJSON = (key, fallback) => {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  };

  const writeJSON = (key, value) => {
    try {
      storage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: isQuota(err) ? 'quota' : 'unknown' };
    }
  };

  const readIndex = () => {
    const i = readJSON(INDEX_KEY, null);
    return i && Array.isArray(i.docs) ? i : { docs: [], currentId: null };
  };

  const writeIndex = index => writeJSON(INDEX_KEY, index);

  const byRecent = (a, b) => b.updated - a.updated;

  /** Keep the index entry for `doc` in step with the document itself. */
  function upsertEntry(index, doc) {
    const entry = index.docs.find(d => d.id === doc.id);
    const next = { id: doc.id, title: doc.title || UNTITLED, updated: doc.updated, words: countWords(doc.text || '') };
    if (entry) Object.assign(entry, next);
    else index.docs.push(next);
  }

  /* ---------- documents ---------- */

  /** Index entries, most recently written first. */
  function listDocs() {
    return readIndex().docs.slice().sort(byRecent);
  }

  function createDoc({ title, text = '' } = {}) {
    const doc = {
      id: newId(),
      title: title ?? autoTitle(text),
      titleAuto: title === undefined,
      text,
      colours: Array(text.length).fill(DEFAULT_COLOUR),
      created: now(),
      updated: now(),
    };
    writeJSON(DOC_KEY(doc.id), doc);
    const index = readIndex();
    upsertEntry(index, doc);
    index.currentId = doc.id;
    writeIndex(index);
    return doc;
  }

  function getDoc(id) {
    if (!id) return null;
    const doc = readJSON(DOC_KEY(id), null);
    if (!doc || !doc.id) return null;
    // Backward compat: documents saved before the ribbon feature have no colours array.
    if (!Array.isArray(doc.colours) || doc.colours.length !== doc.text.length) {
      doc.colours = Array(doc.text.length).fill(DEFAULT_COLOUR);
    }
    return doc;
  }

  /**
   * Write `doc` back. Stamps `updated`, recomputes the cached `words` and, while the title is
   * still automatic, the title too — the document object is updated in place, so the caller's
   * copy stays the truth.
   */
  function saveDoc(doc) {
    if (!doc || !doc.id) return { ok: false, error: 'unknown' };
    if (doc.titleAuto) doc.title = autoTitle(doc.text || '');
    doc.updated = now();
    const written = writeJSON(DOC_KEY(doc.id), doc);
    if (!written.ok) return written;
    const index = readIndex();
    upsertEntry(index, doc);
    const indexed = writeIndex(index);
    return indexed.ok ? { ok: true } : indexed;
  }

  /** Rename by hand: the title stops following the text. Returns the stored doc, or null. */
  function renameDoc(id, title) {
    const doc = getDoc(id);
    if (!doc) return null;
    doc.title = String(title ?? '').trim() || UNTITLED;
    doc.titleAuto = false;
    doc.updated = now();
    const written = writeJSON(DOC_KEY(doc.id), doc);
    if (!written.ok) return null;
    const index = readIndex();
    upsertEntry(index, doc);
    writeIndex(index);
    return doc;
  }

  /** Throw a sheet away. Returns the current id afterwards (the most recent left, or null). */
  function deleteDoc(id) {
    try { storage.removeItem(DOC_KEY(id)); } catch { /* the entry below is what matters */ }
    const index = readIndex();
    index.docs = index.docs.filter(d => d.id !== id);
    if (index.currentId === id) {
      index.docs.sort(byRecent);
      index.currentId = index.docs.length ? index.docs[0].id : null;
    }
    writeIndex(index);
    return index.currentId;
  }

  const getCurrentId = () => readIndex().currentId;

  function setCurrentId(id) {
    const index = readIndex();
    index.currentId = id || null;
    writeIndex(index);
    return index.currentId;
  }

  /* ---------- settings ---------- */

  function getSettings() {
    const stored = readJSON(SETTINGS_KEY, null);
    return { ...DEFAULT_SETTINGS, ...(stored && typeof stored === 'object' ? stored : {}) };
  }

  function saveSettings(partial) {
    const next = { ...getSettings(), ...(partial && typeof partial === 'object' ? partial : {}) };
    writeJSON(SETTINGS_KEY, next);
    return next;
  }

  /* ---------- backup envelope (M7 gives it buttons; the shape lives here) ---------- */

  function exportAll() {
    const docs = listDocs().map(e => getDoc(e.id)).filter(Boolean);
    return { app: 'halcyon', version: 1, exported: new Date(now()).toISOString(), docs };
  }

  /** Restore a backup. A doc whose id is already taken gets a new one: import never overwrites. */
  function importAll(obj) {
    if (!obj || obj.app !== 'halcyon' || obj.version !== 1 || !Array.isArray(obj.docs)) {
      throw new Error('Not a Halcyon backup');
    }
    const index = readIndex();
    let added = 0;
    for (const raw of obj.docs) {
      if (!raw || typeof raw.text !== 'string') continue;
      const wanted = typeof raw.id === 'string' && raw.id ? raw.id : null;
      const taken = !wanted || index.docs.some(d => d.id === wanted) || !!getDoc(wanted);
      const doc = {
        id: taken ? newId() : wanted,
        title: typeof raw.title === 'string' && raw.title ? raw.title : autoTitle(raw.text),
        titleAuto: raw.titleAuto !== false,
        text: raw.text,
        created: Number(raw.created) || now(),
        updated: Number(raw.updated) || now(),
      };
      writeJSON(DOC_KEY(doc.id), doc);
      upsertEntry(index, doc);
      added++;
    }
    writeIndex(index);
    return { added };
  }

  return {
    listDocs, createDoc, getDoc, saveDoc, renameDoc, deleteDoc,
    getCurrentId, setCurrentId, getSettings, saveSettings, exportAll, importAll,
  };
}
