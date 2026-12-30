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
// This file only wires them together: the pickers (./ui/settings.js), the desk (./ui/desk.js) and
// the machine swap included.
import { TAB, SAVE_DEBOUNCE_MS, KEY_PREFIX, LPP, DEFAULT_COLOUR } from './config.js';
import { wake, S, isAwake, isSoundOn, toggleSound, setSoundOn, setVolume } from './sound.js';
import { MACHINES, DEFAULT_MACHINE } from '../art/machines/index.js';
import { DEFAULT_DESK, DESKS } from '../art/desks/index.js';
import { buildMachine, pressKey, moveCarriage, movePaper, bump, ribbon as machineRibbon } from './machine.js';
import { initSheet } from './sheet.js';
import { createTypist } from './typist.js';
import { createDemo } from './demo.js';
import { createStore, memoryStorage, DEMO_ID, SCRATCH_ID } from './store.js';
import { createFolio } from './ui/folio.js';
import { createDesk } from './ui/desk.js';
import { createPickers } from './ui/settings.js';
import { slug } from './words.js';

const $ = id => document.getElementById(id);
const stage = $('stage');
const Q = new URLSearchParams(location.search);
const DEBUG = Q.get('debug') === 'art', GRID = Q.has('grid'), SELFTEST = Q.has('selftest'), FAST = location.hash.includes('fast');

const isMachine = id => MACHINES.some(m => m.id === id);
const isDesk = id => DESKS.some(d => d.id === id);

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

/* ---------- which machine, which desk ---------- */
// The pickers own both choices and the store remembers them (art study §5.3). `?machine=<id>` and
// `?desk=<id>` are the overrides the screenshots and QA use: they win for this load only, and
// nothing is written back until the writer picks something. The Halcyon and the walnut desk are
// the defaults, so a fresh browser boots exactly as it did before the pickers existed.
const wantedMachine = Q.get('machine'), wantedDesk = Q.get('desk');
const bootMachine = isMachine(wantedMachine) ? wantedMachine : (isMachine(settings.machine) ? settings.machine : DEFAULT_MACHINE);
const bootDesk = isDesk(wantedDesk) ? wantedDesk : (isDesk(settings.desk) ? settings.desk : DEFAULT_DESK);

let M = await import(`../art/machines/${bootMachine}/manifest.js`);
buildMachine(stage, M);
document.title = M.MACHINE.name;
$('brand').textContent = M.MACHINE.name.toUpperCase();

if (DEBUG || GRID) import('./debug.js').then(d => d.initDebug({ stage, manifest: M, debug: DEBUG, grid: GRID }));

const desk = createDesk($('desk'), { initial: bootDesk });

/* ---------- sound ---------- */
setSoundOn(settings.sound);
setVolume(settings.volume);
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
  ribbon: settings.ribbon || DEFAULT_COLOUR,
  onUserInput: () => demo.stop(),   // a human keystroke ends the performance
  onChange: () => {
    const doc = typist.state.doc;
    if (doc) { doc.text = typist.state.text; doc.colours = typist.state.colours; }
    scheduleSave();
  },
});
const demo = createDemo({ typist, hint: $('hint'), fast: FAST });

/* ---------- ribbon colour ---------- */
function setRibbonUI(colour) {
  const btn = $('ribbon');
  btn.textContent = colour === 'red' ? 'Ribbon: Red' : 'Ribbon: Black';
  btn.classList.toggle('red', colour === 'red');
  machineRibbon(colour === 'red');
  typist.setRibbon(colour);
}

function toggleRibbon() {
  const colour = typist.toggleRibbon();
  setRibbonUI(colour);
  store.saveSettings({ ribbon: colour });
  typist.focus();
}

// Initialise the ribbon to the stored setting
setRibbonUI(typist.state.ribbon);
$('ribbon').onclick = e => { e.stopPropagation(); wake(); toggleRibbon(); };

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
  onOpen: id => { const doc = store.getDoc(id); if (doc) { showReadView(doc); folio.close(); } },
  onNew: () => { newSheet(); folio.close(); },
  onRename: renameDoc,
  onDelete: deleteDoc,
  onClose: () => typist.focus(),
});

/* ---------- fit ---------- */
function fit() { const s = Math.min(1, innerWidth / 835, innerHeight / (M.STAGE.h + 120)); stage.style.transform = `translateX(-50%) scale(${s})`; }
fit(); addEventListener('resize', fit);

/* ---------- typing, from the machine's own controls ---------- */
// One delegated listener on #stage, so swapping machines needs no re-wiring: the keys, the
// spacebar and the return lever are all inside it, and every one of them goes through
// typist.apply — the same door the keyboard uses. Clicking the machine also hands the keyboard to
// the hidden capture, so the soft keyboard opens on a phone.
stage.addEventListener('pointerdown', e => {
  typist.focus();
  const k = e.target.closest('.key');
  if (k) {
    e.preventDefault(); wake();
    const c = k.dataset.c;
    if (c === 'return') typist.apply({ type: 'newline' }, { user: true });
    else if (c === 'back') typist.apply({ type: 'backspace' }, { user: true });
    else if (c === 'tab') typist.apply({ type: 'text', data: TAB }, { user: true });
    else if (c === 'shift' || c === 'lock') pressKey(k, 160);
    else if (c.length === 1) typist.apply({ type: 'text', data: c }, { user: true });
    return;
  }
  if (e.target.closest('.spacebar')) {
    e.preventDefault(); wake();
    typist.apply({ type: 'text', data: ' ' }, { user: true });
    return;
  }
  if (e.target.closest('.lever')) {
    e.preventDefault(); wake();
    typist.apply({ type: 'newline' }, { user: true });
  }
});

/* ---------- choosing a machine, choosing a desk (art study §5.3) ---------- */
// Both choices are remembered in the store's settings. A machine swap rebuilds #stage from the
// other manifest — the same #carriage/#clip/#sheet/#txt nodes stay put, so the sheet, the page and
// the cursor are exactly where they were; only the machine around them changes. A desk swap only
// touches #desk.
const picks = createPickers({
  host: $('picks'),
  machine: M.MACHINE.id,
  desk: desk.id,
  onMachine: id => setMachine(id),
  onDesk: id => setDesk(id),
});

async function setMachine(id) {
  if (!isMachine(id)) return;
  picks.setMachine(id);                         // the select shows the truth, whoever asked
  if (id === M.MACHINE.id) return;
  flushSave();                                 // the sheet keeps its last keystrokes either way
  M = await import(`../art/machines/${id}/manifest.js`);
  buildMachine(stage, M);
  document.title = M.MACHINE.name;
  $('brand').textContent = M.MACHINE.name.toUpperCase();
  fit();                                       // STAGE.h is per machine
  store.saveSettings({ machine: id });
  sheet.render(typist.state);                  // the same page of the same document...
  movePaper(typist.state.cursor.line % LPP);
  moveCarriage(typist.state.cursor.col, { ret: true });   // ...with the carriage (or element) at the cursor
  typist.focus();
}

function setDesk(id) {
  if (!isDesk(id)) return;
  picks.setDesk(id);
  if (id === desk.id) return;
  desk.set(id);
  store.saveSettings({ desk: id });
}

/* ---------- the Folio, a new sheet, and the read view ---------- */
$('sheets').onclick = e => { e.stopPropagation(); wake(); folio.toggle(); };
$('new').onclick = e => { e.stopPropagation(); wake(); newSheet(); typist.focus(); };

let readDoc = null;  // the doc shown in #read (null when the current sheet was pulled)

/** Show a document in the read-only sheet view (from the folio). */
function showReadView(doc) {
  flushSave();
  readDoc = doc;
  const sheetDiv = sheet.renderReadView(doc.text, doc.colours || [], doc.id);
  const h = $('holder');
  h.replaceChildren(sheetDiv);
  $('putback').hidden = false;
  const sc = Math.min(1, (innerHeight - 110) / Math.max(840, parseInt(sheetDiv.style.height) || 840), (innerWidth - 32) / 600);
  h.style.transform = `translateY(40px) scale(${sc * .9}) rotate(-4deg)`;
  $('read').classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => { h.style.transform = `translateY(-24px) scale(${sc}) rotate(-1.2deg)`; }));
}

/** Put the sheet shown in #read back into the typewriter. */
function putBack() {
  const doc = readDoc;
  $('read').classList.remove('on');
  readDoc = null;
  if (doc) {
    // A folio sheet: load it into the machine.
    // If it's already the current sheet, just wake it (the read view is a preview).
    if (typist.state.doc && typist.state.doc.id === doc.id) {
      typist.state.busy = false;
      sheet.render(typist.state);
      movePaper(typist.state.cursor.line % LPP);
      moveCarriage(typist.state.cursor.col, { ret: true });
    } else {
      openDoc(doc, { feed: true });
    }
    folio.render();
  }
  typist.focus();
}

/** Close the read view and keep typing on the current sheet. */
function closeRead() {
  // If the current sheet was pulled up, feed it back in.
  if (!readDoc) {
    typist.state.busy = false;
    sheet.feedIn(typist.state.cursor.line % LPP, 450);
    moveCarriage(typist.state.cursor.col, { ret: true });
  }
  $('read').classList.remove('on');
  readDoc = null;
  $('putback').hidden = true;
  typist.focus();
}

/** Download the sheet currently shown in #read as a plain .txt file. */
function downloadRead() {
  const doc = readDoc || typist.state.doc;
  if (!doc) return;
  const blob = new Blob([doc.text || ''], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug(doc.title || 'halcyon-sheet')}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('putback').onclick = () => { wake(); putBack(); };
$('read-download').onclick = () => { wake(); downloadRead(); };
$('read-close').onclick = () => { wake(); closeRead(); };

// Escape closes the read view
addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('read').classList.contains('on') && !folio.isOpen()) {
    closeRead();
  }
});

$('pull').onclick = e => {
  e.stopPropagation();
  if (typist.state.busy) return;
  wake(); typist.focus(); demo.stop();
  typist.state.busy = true;
  S.zip();
  readDoc = null;
  $('putback').hidden = true;
  const paper = sheet.el;
  const copy = paper.cloneNode(true);
  copy.removeAttribute('id');
  for (const el of copy.querySelectorAll('[id]')) el.removeAttribute('id');
  copy.className = 'sheet';
  paper.classList.add('pull');
  paper.style.transform = 'translateY(-1500px)';
  const turning = setInterval(bump, 90);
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
  import('./selftest.js').then(m => m.run({ typist, store, openDoc, save: flushSave, deleteDoc, setMachine, setDesk }));
} else if (DEBUG || GRID) {
  // art tuning: an empty sheet, so the composition holds still
  typist.load({ id: SCRATCH_ID, text: '' }, { feed: false });
} else {
  openDoc(bootDoc(), { feed: true });
}
typist.focus();
