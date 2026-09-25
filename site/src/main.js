// The Halcyon No. 4 — boot and wiring.
// Split out of the prototype (reference/typewriter-original.html) with no behaviour change:
// the CSS lives in styles/app.css, the sound kit in ./sound.js and the constants in ./config.js.
//
// Since M2 the machine — carriage, platen, body, spools, wordmark, keys, spacebar — is built by
// ./machine.js from a per-machine manifest (site/art/machines/<id>/manifest.js).
// Since M3 the text, the cursor and every keystroke belong to ./typist.js, the page on the paper
// to ./sheet.js and the first-run letter to ./demo.js.
// Since M4 the sheet you are typing on is a document in ./store.js: it autosaves, it is listed in
// the Folio (./ui/folio.js) and it is reopened on the page and column you left it at.
// This file only wires them together.
import { TAB, SAVE_DEBOUNCE_MS, KEY_PREFIX } from './config.js';
import { wake, S, isAwake, isSoundOn, toggleSound, setSoundOn, setVolume } from './sound.js';
import { MACHINES, DEFAULT_MACHINE } from '../art/machines/index.js';
import { buildMachine, keyEl, pressKey, moveCarriage, movePaper, bump } from './machine.js';
import { initSheet } from './sheet.js';
import { createTypist } from './typist.js';
import { createDemo } from './demo.js';
import { createStore, memoryStorage, DEMO_ID, SCRATCH_ID } from './store.js';
import { createFolio } from './ui/folio.js';

const $ = id => document.getElementById(id);
const stage = $('stage');

/* ---------- which machine ---------- */
// DEFAULT_MACHINE boots. ?machine=<id> overrides it: the hook the screenshots and QA use, and
// the one M8's settings picker can keep as an override. The manifest is the art contract, so
// no coordinate lives in this file.
const Q = new URLSearchParams(location.search);
const want = Q.get('machine');
const M = await import(`../art/machines/${MACHINES.some(m => m.id === want) ? want : DEFAULT_MACHINE}/manifest.js`);
buildMachine(stage, M);
document.title = M.MACHINE.name;
$('brand').textContent = M.MACHINE.name.toUpperCase();

const DEBUG = Q.get('debug') === 'art', GRID = Q.has('grid'), SELFTEST = Q.has('selftest'), FAST = location.hash.includes('fast');
if (DEBUG || GRID) import('./debug.js').then(d => d.initDebug({ stage, manifest: M, debug: DEBUG, grid: GRID }));

/* ---------- the documents ---------- */
// localStorage is the home of every sheet; a browser that refuses it (private mode, blocked
// cookies) gets the in-memory shim instead, so the app still runs — it just forgets.
function openStorage() {
  try {
    const s = window.localStorage;
    s.getItem(KEY_PREFIX + 'probe');         // reading is what throws when storage is blocked
    return s;
  } catch {
    console.warn('halcyon: localStorage is not available, sheets will not be kept');
    return memoryStorage();
  }
}

// ?selftest=1 must never touch the writer's real sheets (plan §8 M3/M4).
const store = createStore(SELFTEST ? memoryStorage() : openStorage());
const settings = store.getSettings();
setSoundOn(settings.sound);
setVolume(settings.volume);

/* ---------- sound ---------- */
function updSnd() { $('snd').textContent = 'Sound: ' + (isAwake() && isSoundOn() ? 'on' : 'off'); }
function wakeSound() { wake(); updSnd(); }
addEventListener('pointerdown', wakeSound);
addEventListener('keydown', wakeSound);
$('snd').onclick = e => {
  e.stopPropagation(); wakeSound();
  store.saveSettings({ sound: toggleSound() });
  updSnd(); typist.focus();
};

/* ---------- the sheet, the typist, the demo ---------- */
const sheet = initSheet($('sheet'), $('txt'));
const typist = createTypist({
  capture: $('capture'),
  sheet,
  bell: settings.bell,
  onUserInput: () => demo.stop(),   // a human keystroke ends the performance
  onChange: () => {
    const doc = typist.state.doc;
    if (doc) doc.text = typist.state.text;   // the document is the truth the store writes
    scheduleSave();
  },
});
const demo = createDemo({ typist, hint: $('hint'), fast: FAST });

/* ---------- autosave ---------- */
// Every keystroke lands in the document in memory; the store is written once the typing pauses,
// and immediately when the page is hidden or closed.
let saveTimer = null;

const isStored = doc => !!doc && !!doc.id && doc.id !== SCRATCH_ID && doc.id !== DEMO_ID;

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, SAVE_DEBOUNCE_MS);
}

function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const doc = typist.state.doc;
  if (!isStored(doc)) return;                // the scratch and demo sheets are never documents
  doc.text = typist.state.text;
  const res = store.saveDoc(doc);
  if (!res.ok) {
    console.warn('halcyon: the sheet could not be saved', res.error);
    $('hint').textContent = res.error === 'quota'
      ? "Couldn't save — storage is full."
      : "Couldn't save this sheet.";
    return;
  }
  folio.syncTitle(doc);                      // the auto title follows the first line
  folio.render();
}

addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
addEventListener('pagehide', flushSave);

/* ---------- opening, making, renaming, throwing away ---------- */
function openDoc(doc, { feed = true } = {}) {
  if (!doc) return;
  flushSave();                               // the sheet being left keeps its last keystrokes
  store.setCurrentId(doc.id);
  typist.load(doc, { feed });
  folio.syncTitle(doc);
  folio.render();
}

function newSheet() {
  $('read').classList.remove('on');
  const doc = store.createDoc({ text: '' });
  openDoc(doc, { feed: true });
  S.ret(24);
  $('hint').textContent = 'A fresh sheet. Write something you mean.';
}

function renameDoc(id, title) {
  const renamed = store.renameDoc(id, title);
  if (!renamed) return;
  const doc = typist.state.doc;
  if (doc && doc.id === id) { doc.title = renamed.title; doc.titleAuto = false; }
  folio.syncTitle(doc);                      // the header always shows the sheet you are on
  folio.render();
}

function deleteDoc(id) {
  const wasCurrent = typist.state.doc?.id === id;
  const currentId = store.deleteDoc(id);
  if (!wasCurrent) { folio.render(); return; }
  // The sheet that was on the machine is gone: let go of it before anything else flushes, or the
  // pending autosave would write it straight back.
  typist.state.doc = null;
  const next = currentId ? store.getDoc(currentId) : null;
  if (next) openDoc(next, { feed: false });
  else newSheet();                           // the last sheet went: roll a clean one in
}

const folio = createFolio({
  store,
  els: { drawer: $('folio'), list: $('folio-list'), empty: $('folio-empty'), scrim: $('folio-scrim'), confirm: $('folio-confirm'), title: $('doctitle') },
  onOpen: id => { const doc = store.getDoc(id); if (doc) { openDoc(doc); folio.close(); } },
  onNew: () => { newSheet(); folio.close(); },
  onRename: renameDoc,
  onDelete: deleteDoc,
  onClose: () => typist.focus(),
});

/* ---------- fit ---------- */
function fit() { const s = Math.min(1, innerWidth / 835, innerHeight / (M.STAGE.h + 120)); stage.style.transform = `translateX(-50%) scale(${s})`; }
fit(); addEventListener('resize', fit);

/* ---------- typing, from the machine's own controls ---------- */
// Clicking the machine hands the keyboard to the hidden capture, so the soft keyboard opens on
// a phone. Every control goes through typist.apply: the same door the keyboard uses.
stage.addEventListener('pointerdown', () => typist.focus());

$('keys').addEventListener('pointerdown', e => {
  const k = e.target.closest('.key'); if (!k) return;
  e.preventDefault(); wake(); typist.focus();
  const c = k.dataset.c;
  if (c === 'return') typist.apply({ type: 'newline' }, { user: true });
  else if (c === 'back') typist.apply({ type: 'backspace' }, { user: true });
  else if (c === 'tab') typist.apply({ type: 'text', data: TAB }, { user: true });
  else if (c === 'shift' || c === 'lock') pressKey(k, 160);
  else if (c.length === 1) typist.apply({ type: 'text', data: c }, { user: true });
});
keyEl.space.addEventListener('pointerdown', e => {
  e.preventDefault(); wake(); typist.focus();
  typist.apply({ type: 'text', data: ' ' }, { user: true });
});
if (keyEl.lever) keyEl.lever.addEventListener('pointerdown', e => {
  e.preventDefault(); wake(); typist.focus();
  typist.apply({ type: 'newline' }, { user: true });
});

/* ---------- the Folio, a new sheet, and pulling the sheet out ---------- */
$('sheets').onclick = e => { e.stopPropagation(); wake(); folio.toggle(); };
$('new').onclick = e => { e.stopPropagation(); wake(); newSheet(); typist.focus(); };

$('pull').onclick = e => {
  e.stopPropagation();
  if (typist.state.busy) return;
  wake(); typist.focus(); demo.stop();
  typist.state.busy = true;
  S.zip();
  const paper = sheet.el;
  const copy = paper.cloneNode(true);
  copy.removeAttribute('id');
  for (const el of copy.querySelectorAll('[id]')) el.removeAttribute('id');   // no duplicate ids on the page
  copy.className = 'sheet';
  paper.classList.add('pull');
  paper.style.transform = 'translateY(-1500px)';
  const turning = setInterval(bump, 90);      // the platen turning: its knurled knobs are art now
  setTimeout(() => {
    clearInterval(turning);
    const h = $('holder');
    h.replaceChildren(copy);
    const sc = Math.min(1, (innerHeight - 110) / Math.max(840, copy.scrollHeight || 840), (innerWidth - 32) / 600);
    h.style.transform = `translateY(40px) scale(${sc * .9}) rotate(-4deg)`;
    $('read').classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => { h.style.transform = `translateY(-24px) scale(${sc}) rotate(-1.2deg)`; }));
  }, 1000);
};

$('fresh').onclick = () => { newSheet(); typist.focus(); };

/* ---------- boot ---------- */
// The sheet you had open is the sheet you get back; with no sheets at all, a clean one.
function bootDoc() {
  const current = store.getCurrentId();
  const doc = current ? store.getDoc(current) : null;
  if (doc) return doc;                       // the index still points at a sheet that exists
  const recent = store.listDocs()[0];
  if (recent) return store.getDoc(recent.id);   // no current id: the most recent sheet
  // No sheets at all. The plan's branch here is "if seenDemo, a blank doc, else run the demo",
  // and the first-run demo is M9's — so for now both land on a blank doc (settings.seenDemo
  // is read by M9, which also sets it).
  return store.createDoc({ text: '' });
}

if (SELFTEST) {
  // headless: no demo, no sound, and a storage shim (main.js above) that leaves real sheets alone
  setSoundOn(false);
  openDoc(bootDoc(), { feed: false });       // the writer's boot, minus the animation
  import('./selftest.js').then(m => m.run({ typist, store, openDoc, save: flushSave, deleteDoc }));
} else if (DEBUG || GRID) {
  // art tuning: an empty sheet, so the composition holds still
  typist.load({ id: SCRATCH_ID, text: '' }, { feed: false });
} else {
  openDoc(bootDoc(), { feed: true });
}
typist.focus();
