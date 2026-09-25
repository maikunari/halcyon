// Input capture, the edit ops, and the effects they drive (plan §5.5).
//
// ONE code path. The hidden #capture textarea, the on-screen keys, the spacebar, the return
// lever, the demo and the selftest all end up in apply(op) — so there is exactly one place that
// edits the text, and the demo cannot drift away from what a real keystroke does.
//
// The document state lives here, in memory, for M3: { doc, text, layout, cursor, bellLine, busy }.
// M4 hands `onChange` to store.js for autosave and gives `state.doc` a real id.
import { COLS, BELL_COL, LPP, TAB } from './config.js';
import { layout } from './layout.js';
import { keyEl, pressKey, fireBar, vibrate, spinSpools, moveCarriage, movePaper, leverPull, bump } from './machine.js';
import { S } from './sound.js';

// Pull-away and feed-in each take this long: 900 ms for the whole page turn (plan §5.5).
const PAGE_MS = 450;

// The prototype's shifted table (reference/typewriter-original.html line 166).
const SHIFTED = { '!': '1', '"': '2', '#': '3', '$': '4', '%': '5', '_': '6', '&': '7', "'": '8', '(': '9', ')': '0', '*': '-', ':': ';', '?': '/' };

const wait = ms => new Promise(r => setTimeout(r, ms));
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// how many ratchet clicks a return is worth: a long line takes longer to run back
const retCount = col => Math.max(3, Math.round(col / 5));

/**
 * @param {object} opts
 * @param {HTMLTextAreaElement} opts.capture the hidden input the soft keyboard talks to
 * @param {{render: Function, pullAway: Function, feedIn: Function}} opts.sheet
 * @param {(state: object) => void} [opts.onChange] fired after every render (M4 autosave, M5 stats)
 * @param {() => void} [opts.onUserInput] fired before a human's op, never before the demo's
 */
export function createTypist({ capture, sheet, onChange, onUserInput, bell = true } = {}) {
  const state = {
    doc: { id: 'scratch', text: '' },
    text: '',
    layout: layout('', COLS),
    cursor: { line: 0, col: 0 },
    bellLine: -1,
    busy: false,          // true while a page turn is in flight: effects are skipped, text still lands
  };

  const pageOf = line => Math.floor(line / LPP);
  const lineOnPage = () => state.cursor.line % LPP;

  /** The keycap a character belongs to, and whether SHIFT goes down with it. */
  function keyFor(ch) {
    const base = SHIFTED[ch] || ch.toLowerCase();
    const shift = ch !== ch.toLowerCase() || !!SHIFTED[ch];
    return { base, shift, key: base === ' ' ? keyEl.space : keyEl[base] || null };
  }

  /** Everything that moves or sounds for one op. Never called while busy. */
  function effects(op, data, before) {
    if (op.type === 'text' && data.length === 1) {
      const { base, shift, key } = keyFor(data);
      pressKey(key);
      if (shift) pressKey(keyEl.shift, 140);
      fireBar(base); vibrate(); spinSpools();
      if (data === ' ') S.space(); else S.clack();
    } else if (op.type === 'backspace') {
      pressKey(keyEl.back); S.tick();
    } else if (op.type === 'newline') {
      pressKey(keyEl.return, 160); leverPull(); S.ret(retCount(before.col));
    } else {
      S.zip();                                   // a paste, or a whole word arriving at once
    }

    // Word wrap is the carriage returning by itself: the lever swings and the ratchet runs back.
    if (state.cursor.line > before.line && op.type !== 'newline') {
      leverPull();
      S.ret(retCount(before.col));
    }

    // The margin bell rings once per line, as the carriage reaches the margin.
    if (state.cursor.col >= BELL_COL && state.bellLine !== state.cursor.line) {
      state.bellLine = state.cursor.line;
      if (bell) S.bell();
    }
  }

  function settle() {
    sheet.render(state);
    movePaper(lineOnPage());
    onChange?.(state);
  }

  /**
   * Apply one edit op. `{type:'text'|'newline'|'backspace'|'paste'}`.
   * Pass `{user:true}` for anything a human did, so the demo knows to stand down.
   * Returns a promise that settles when the op (including any page turn) has landed.
   */
  async function apply(op, { user = false } = {}) {
    if (user) onUserInput?.();

    const data = op.data ?? '';
    const before = { line: state.cursor.line, col: state.cursor.col };
    const beforePage = pageOf(before.line);

    if (op.type === 'text' || op.type === 'paste') state.text += data;
    else if (op.type === 'newline') state.text += '\n';
    else if (op.type === 'backspace') { if (!state.text.length) return; state.text = state.text.slice(0, -1); }
    else return;

    state.layout = layout(state.text, COLS);
    state.cursor = state.layout.cursor;

    const returned = op.type === 'newline' || state.cursor.line > before.line;
    if (!state.busy) effects(op, data, before);
    moveCarriage(state.cursor.col, { ret: returned });

    // Only a keystroke or a return turns the page: a paste or a backspace across the boundary
    // just re-renders, because there is no single moment to hang the animation on.
    const animated = op.type === 'newline' || (op.type === 'text' && data.length === 1);
    const turn = animated && pageOf(state.cursor.line) !== beforePage && !state.busy;
    if (!turn || reducedMotion()) { settle(); return; }

    state.busy = true;
    S.zip();
    sheet.pullAway(PAGE_MS);
    await wait(PAGE_MS);
    sheet.render(state);
    movePaper(lineOnPage());
    sheet.feedIn(lineOnPage(), PAGE_MS);
    bump(); S.ret(12);
    await wait(PAGE_MS);
    state.busy = false;
    onChange?.(state);
  }

  /** A blank sheet: used by "Roll in a fresh sheet" (M4 will make it a new document). */
  function reset() {
    state.text = '';
    state.layout = layout('', COLS);
    state.cursor = state.layout.cursor;
    state.bellLine = -1;
    moveCarriage(0, { ret: true });
    settle();
  }

  /** Give the hidden input the focus, so the keyboard (soft or not) reaches us. */
  function focus() {
    if (!capture) return;
    try { capture.focus({ preventScroll: true }); } catch { capture.focus(); }
  }

  /* ---------- capture: the single door for real typing ---------- */

  if (capture) {
    capture.addEventListener('beforeinput', e => {
      // Let an IME compose in the textarea; compositionend delivers the finished text.
      if (e.isComposing || e.inputType === 'insertCompositionText') return;
      let op = null;
      if (e.inputType === 'insertText') { if (e.data) op = { type: 'text', data: e.data }; }
      else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') op = { type: 'newline' };
      else if (e.inputType === 'deleteContentBackward') op = { type: 'backspace' };
      e.preventDefault();                       // every inputType is ours, handled or ignored
      if (op) apply(op, { user: true });
    });

    capture.addEventListener('compositionend', e => {
      const data = e.data;
      capture.value = '';
      if (data) apply({ type: 'text', data }, { user: true });
    });

    capture.addEventListener('paste', e => {
      e.preventDefault();
      const data = (e.clipboardData?.getData('text/plain') || '').replace(/\r\n?/g, '\n');
      if (data) apply({ type: 'paste', data }, { user: true });
    });

    capture.addEventListener('keydown', e => {
      if (e.key === 'Tab') { e.preventDefault(); apply({ type: 'text', data: TAB }, { user: true }); }
      else if (e.key === 'Shift') pressKey(keyEl.shift, 160);
    });
  }

  return { state, apply, reset, focus, keyFor };
}
