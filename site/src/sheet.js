// The sheet: renders the current page's glyphs, and plays the two halves of a page turn.
// Owns #sheet (the paper) and #txt (the glyph layer); machine.js owns the resting position of
// the paper (movePaper), so the only transform written here is the transient page-turn one.
//
// Glyph styling is deterministic (jitter.js), keyed off the document id, so text already on the
// page never shifts when more is typed.
import { CW, LH, LPP } from './config.js';
import { glyphStyle, hashString } from './jitter.js';

let el = null;    // .sheet — the paper
let txt = null;   // #txt — the glyph layer inside it
let seed = 0;
let seedFor = null;

/** @param {HTMLElement} sheetEl the .sheet element @param {HTMLElement} txtEl the #txt element */
export function initSheet(sheetEl, txtEl) {
  el = sheetEl; txt = txtEl;
  return { el, render, pullAway, feedIn };
}

/** Rebuild #txt for the page the cursor is on. At most LPP × COLS glyphs, spaces included as blanks. */
export function render(state) {
  if (!txt) return;
  if (seedFor !== state.doc.id) { seed = hashString(state.doc.id); seedFor = state.doc.id; }

  const { lines, cursor } = state.layout;
  const page = Math.floor(cursor.line / LPP);
  const from = page * LPP;
  const to = Math.min(from + LPP, lines.length);

  const frag = document.createDocumentFragment();
  for (let li = from; li < to; li++) {
    const line = lines[li];
    for (let col = 0; col < line.length; col++) {
      const g = line[col];
      if (g.ch === ' ') continue;                      // the platen leaves no mark for a space
      const s = glyphStyle(seed, g.i, g.ch);
      const i = document.createElement('i');
      i.textContent = g.ch;
      i.style.cssText =
        `left:${col * CW}px;top:${(li - from) * LH}px;` +
        `transform:translate(${s.dx}px,${s.dy}px) rotate(${s.rot}deg);` +
        `color:rgba(28,22,34,${s.alpha});` +
        `text-shadow:0 0 ${s.blur}px rgba(28,22,34,${s.alpha * .7})` +
        (s.mask === null ? '' :
          `;-webkit-mask-image:linear-gradient(${s.mask}deg,rgba(0,0,0,.3),#000 70%);` +
          `mask-image:linear-gradient(${s.mask}deg,rgba(0,0,0,.3),#000 70%)`);
      frag.appendChild(i);
    }
  }
  txt.replaceChildren(frag);
}

/**
 * Pull the finished page up out of the platen, using the prototype's .pull easing at the
 * shorter page-turn duration. The caller swaps the page content while the paper is off-screen.
 */
export function pullAway(ms) {
  if (!el) return;
  el.classList.remove('feed');
  el.classList.add('pull');
  el.style.transitionDuration = ms + 'ms';
  el.style.transform = 'translateY(-1500px)';
}

/** Drop the next page in from below and let it settle at `lineOnPage`, using the .feed easing. */
export function feedIn(lineOnPage, ms) {
  if (!el) return;
  el.classList.remove('pull');
  el.style.transitionDuration = '0ms';
  el.style.transform = 'translateY(900px)';
  void el.offsetHeight;                                 // commit the off-screen start before feeding
  el.classList.add('feed');
  el.style.transitionDuration = ms + 'ms';
  el.style.transform = `translateY(${-lineOnPage * LH}px)`;
  clearTimeout(el._feed);
  el._feed = setTimeout(() => { el.classList.remove('feed'); el.style.transitionDuration = ''; }, ms + 60);
}
