// The Halcyon No. 4 — boot and wiring.
// Split out of the prototype (reference/typewriter-original.html) with no behaviour change:
// the CSS lives in styles/app.css, the sound kit in ./sound.js and the constants in ./config.js.
//
// Since M2 the machine — carriage, platen, body, spools, wordmark, keys, spacebar — is built by
// ./machine.js from a per-machine manifest (site/art/machines/<id>/manifest.js).
// Since M3 the text, the cursor and every keystroke belong to ./typist.js, the page on the paper
// to ./sheet.js and the first-run letter to ./demo.js. This file only wires them together.
import { TAB } from './config.js';
import { wake, S, isAwake, isSoundOn, toggleSound, setSoundOn } from './sound.js';
import { MACHINES, DEFAULT_MACHINE } from '../art/machines/index.js';
import { buildMachine, keyEl, pressKey, moveCarriage, movePaper, bump } from './machine.js';
import { initSheet } from './sheet.js';
import { createTypist } from './typist.js';
import { createDemo } from './demo.js';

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

/* ---------- sound ---------- */
function updSnd() { $('snd').textContent = 'Sound: ' + (isAwake() && isSoundOn() ? 'on' : 'off'); }
function wakeSound() { wake(); updSnd(); }
addEventListener('pointerdown', wakeSound);
addEventListener('keydown', wakeSound);
$('snd').onclick = e => { e.stopPropagation(); wakeSound(); toggleSound(); updSnd(); typist.focus(); };

/* ---------- the sheet, the typist, the demo ---------- */
const sheet = initSheet($('sheet'), $('txt'));
const typist = createTypist({
  capture: $('capture'),
  sheet,
  onUserInput: () => demo.stop(),   // a human keystroke ends the performance
});
const demo = createDemo({ typist, hint: $('hint'), fast: FAST });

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

/* ---------- pull the sheet / fresh sheet ---------- */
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

$('fresh').onclick = () => {
  $('read').classList.remove('on');
  typist.reset();
  const paper = sheet.el;
  paper.classList.remove('pull');
  paper.style.transform = 'translateY(900px)';
  void paper.offsetHeight;
  paper.classList.add('feed');
  S.ret(24);
  moveCarriage(0, { ret: true });
  movePaper(0);
  $('hint').textContent = 'A fresh sheet. Write something you mean.';
  setTimeout(() => { paper.classList.remove('feed'); typist.state.busy = false; typist.focus(); }, 1250);
};

/* ---------- boot ---------- */
if (SELFTEST) {
  // headless: no demo, no sound (M4 adds the in-memory storage shim alongside store.js)
  setSoundOn(false);
  import('./selftest.js').then(m => m.run({ typist }));
} else if (!DEBUG && !GRID) {
  // the demo is disabled in the art-tuning modes so the composition holds still
  setTimeout(() => demo.start(), FAST ? 50 : 1400);
}
typist.focus();
