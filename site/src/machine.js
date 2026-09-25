// Builds the machine on #stage from a per-machine manifest (site/art/machines/<id>/manifest.js).
// All art is <img> only — never inlined, never fetched — so gradient ids inside an AI-made SVG
// cannot collide and a missing final art file falls back once to art/placeholder/<name>.svg.
// The manifest is the art contract: every coordinate below comes from it (plan §6.1/§6.2).
//
// Two mechanisms, switched by MACHINE.mechanism:
//   'typebar'  — carriage slides, typebar flies, ribbon spools spin, lever returns.
//   'element'  — the carriage never moves; a type element glides along the trough and strikes.
import { CW, LH } from './config.js';

const NS = 'http://www.w3.org/2000/svg';
// The resting typebar order in the basket: the fan the body art draws, and the order fireBar()
// picks a bar from. The arc itself (centre, radii, angles) comes from BASKET.
const BARS = 'qwertyuiopasdfghjkl;zxcvbnm,./1234567890-';

export const keyEl = {};                    // character or key id -> element ('space' and 'lever' too)

let M = null, stage = null, car = null, sheet = null;
let backEl = null, leverEl = null, elementEl = null, vibEl = null;
const spools = [], flyers = [];
let kturn = 0, spin = 0;

/* ---------- building ---------- */

// one art layer: an <img> whose box is the manifest box, with the placeholder fallback
function art(name, box, cls = '', fallback = name) {
  const el = document.createElement('img');
  el.className = 'art' + (cls ? ' ' + cls : '');
  el.alt = ''; el.draggable = false;
  el.src = `art/machines/${M.MACHINE.id}/${name}`;
  el.onerror = () => { el.onerror = null; el.src = 'art/placeholder/' + fallback; };
  if (box) Object.assign(el.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' });
  return el;
}

function svg(name, attrs = {}) {
  const el = document.createElementNS(NS, name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

// The wordmark is code, not art, so it is always crisp and correctly spelled (plan §6.1).
function wordmark(W) {
  const root = svg('svg', { class: 'wordmark', viewBox: `0 0 ${M.STAGE.w} ${M.STAGE.h}` });
  const defs = svg('defs');
  const grad = svg('linearGradient', { id: 'wm', x1: 0, y1: 0, x2: 0, y2: 1 });
  for (const [offset, color] of W.fill) grad.appendChild(svg('stop', { offset, 'stop-color': color }));
  defs.appendChild(grad); root.appendChild(defs);
  const main = svg('text', { x: W.x, y: W.y, 'text-anchor': 'middle', 'font-family': W.font,
    'font-size': W.size, 'letter-spacing': W.spacing, 'font-weight': W.weight || 700, fill: 'url(#wm)' });
  main.textContent = W.text; root.appendChild(main);
  if (W.sub) {
    const sub = svg('text', { x: W.x, y: W.subY, 'text-anchor': 'middle', 'font-family': W.subFont || W.font,
      'font-size': W.subSize || 11, 'letter-spacing': W.subSpacing ?? 6, 'font-weight': 700, fill: W.subFill });
    sub.textContent = W.sub; root.appendChild(sub);
  }
  return root;
}

function makeKey(x, y, w, d, label, wide, shape, id) {
  const K = M.KEYCAP;
  const k = document.createElement('div');
  k.className = `key ${shape || K.shape || 'round'}${wide ? ' wide' : ''}${K.stem === false ? ' nostem' : ''}`;
  Object.assign(k.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: d + 'px',
    marginLeft: (-w / 2) + 'px', marginTop: (-d / 2) + 'px' });
  k.appendChild(art(wide ? K.wideSrc : K.src, null, 'capart', wide ? 'keycap-wide.svg' : 'keycap.svg'));
  const s = document.createElement('span');
  s.textContent = label;
  const long = wide || label.length > 1;
  Object.assign(s.style, { color: K.label.color, fontFamily: K.label.font, fontWeight: K.label.weight || 700,
    fontSize: (long ? K.label.wideSize || 11 : d * (K.label.scale || .44)) + 'px',
    letterSpacing: long ? '.1em' : '0', paddingTop: (K.label.dy || 0) + 'px' });
  k.appendChild(s);
  k.dataset.c = id;
  keyEl[id] = k;
  return k;
}

// Builds (or rebuilds) the machine. #carriage/#clip/#sheet/#txt stay the same nodes, so a
// rebuild never disturbs the sheet or the glyphs already on it (M8 swaps machines this way).
export function buildMachine(stageEl, manifest) {
  M = manifest; stage = stageEl;
  for (const k in keyEl) delete keyEl[k];
  spools.length = 0; flyers.length = 0; kturn = 0; spin = 0;

  stage.style.height = M.STAGE.h + 'px';
  car = stage.querySelector('#carriage');
  const clip = car.querySelector('#clip');
  sheet = clip.querySelector('.sheet');
  for (const el of [...car.children]) if (el !== clip) el.remove();
  for (const el of [...stage.children]) if (el !== car) el.remove();
  Object.assign(car.style, { left: M.CARRIAGE.x + 'px', top: M.CARRIAGE.y + 'px',
    width: M.CARRIAGE.w + 'px', height: M.CARRIAGE.h + 'px' });
  // A fresh machine starts at rest: the carriage transform belongs to the machine that was just
  // torn down (an element machine never moves it, so it would otherwise keep the last machine's
  // offset). setMachine puts it back at the cursor straight after.
  car.style.transform = '';

  const A = M.ART;
  // inside the carriage, back to front: lever, platen, sheet (#clip), paper bail
  if (A.lever) {
    leverEl = art(A.lever.src, A.lever.box, 'lever');
    leverEl.style.transformOrigin = `${A.lever.pivot.x}px ${A.lever.pivot.y}px`;
    car.insertBefore(leverEl, clip);
    keyEl.lever = leverEl;
  } else leverEl = null;
  backEl = art(A.carriageBack.src, A.carriageBack.box, 'carriage-back');
  car.insertBefore(backEl, clip);
  car.appendChild(art(A.carriageFront.src, A.carriageFront.box, 'carriage-front'));

  // stage layers, back to front
  stage.appendChild(art(A.body.src, A.body.box, 'body'));
  if (M.SPOOL) for (const s of M.SPOOL.at) {
    // the cup is drawn in perspective: a wrapper squashes the circle, the img spins inside it
    const wrap = document.createElement('div');
    wrap.className = 'spoolwrap';
    Object.assign(wrap.style, { left: (s.cx - s.r) + 'px', top: (s.cy - s.r) + 'px',
      width: 2 * s.r + 'px', height: 2 * s.r + 'px', transform: `scaleY(${M.SPOOL.tilt || 1})` });
    wrap.appendChild(art(M.SPOOL.src, { x: 0, y: 0, w: 2 * s.r, h: 2 * s.r }, 'spool'));
    stage.appendChild(wrap);
    spools.push(wrap.firstChild);
  }
  if (M.WORDMARK) stage.appendChild(wordmark(M.WORDMARK));
  if (M.ELEMENT) {
    const E = M.ELEMENT;
    elementEl = document.createElement('div');
    elementEl.className = 'element';
    Object.assign(elementEl.style, { left: (M.STRIKE.x0 - E.hot.x) + 'px', top: (M.STRIKE.y - E.hot.y) + 'px',
      width: E.box.w + 'px', height: E.box.h + 'px' });
    elementEl.appendChild(art(E.src, { x: 0, y: 0, w: E.box.w, h: E.box.h }, 'element-art'));
    stage.appendChild(elementEl);
  } else elementEl = null;

  if (M.MACHINE.mechanism === 'typebar') {
    if (M.BASKET) for (let i = 0; i < 3; i++) {
      const b = document.createElement('div');
      b.className = 'bar';
      stage.appendChild(b); flyers.push(b);
    }
    if (M.GUIDE) {
      const g = document.createElement('div');
      g.className = 'guide';
      Object.assign(g.style, M.GUIDE);
      stage.appendChild(g);
    }
    if (M.VIBRATOR) {
      vibEl = document.createElement('div');
      vibEl.className = 'vib';
      Object.assign(vibEl.style, M.VIBRATOR);
      stage.appendChild(vibEl);
    }
  } else vibEl = null;

  // keyboard
  const K = M.KEYCAP;
  const keys = document.createElement('div');
  keys.id = 'keys';
  for (const r of M.ROWS) [...r.chars].forEach((ch, i) => {
    const x = M.KEY_CENTER_X + r.offset + (i - (r.chars.length - 1) / 2) * r.pitch;
    keys.appendChild(makeKey(x, r.y, K.shape === 'square' ? r.d * (K.aspect || 1) : r.d, r.d,
      K.upper ? ch.toUpperCase() : ch, false, K.shape, ch));
  });
  for (const w of M.WIDE_KEYS) {
    const round = w.shape === 'round';
    keys.appendChild(makeKey(w.x, w.y, round ? w.d : (w.w || w.d * K.wideAspect), w.d, w.label,
      !round, round ? K.shape : 'wide', w.id));
  }
  stage.appendChild(keys);

  if (A.spacebar) {
    const sp = art(A.spacebar.src, A.spacebar.box, 'spacebar');
    stage.appendChild(sp);
    keyEl.space = sp;
  }

  return { MACHINE: M.MACHINE, STAGE: M.STAGE, CARRIAGE: M.CARRIAGE };
}

/* ---------- animations (the prototype's mechanics, driven by the manifest) ---------- */

export function pressKey(el, ms = 110) {
  if (!el) return;
  el.classList.add('down');
  clearTimeout(el._down);
  el._down = setTimeout(() => el.classList.remove('down'), ms);
}

// typebar: one bar flies from its resting place in the basket to the strike point.
// element: the ball tilts and rotates, standing in for the Selectric's tilt-and-rotate.
export function fireBar(ch) {
  if (M.MACHINE.mechanism !== 'typebar') return strikeElement();
  const B = M.BASKET; if (!B) return;
  const k = BARS.indexOf(String(ch).toLowerCase()); if (k < 0) return;
  const a = ((B.a0 ?? 14) + k * ((B.a1 ?? 166) - (B.a0 ?? 14)) / (BARS.length - 1)) * Math.PI / 180;
  const px = B.cx + B.rOut * Math.cos(a), py = B.cy + (B.ry || 112) * Math.sin(a);
  const sx = M.STRIKE.x, sy = M.STRIKE.y;
  const L = Math.hypot(sx - px, sy - py), ang = Math.atan2(sy - py, sx - px) * 180 / Math.PI - 90;
  const b = flyers[kturn++ % flyers.length];
  b.style.cssText = `left:${px}px;top:${py}px;height:${L}px`;
  b.animate([{ transform: `rotate(${ang}deg) scaleY(.2)`, opacity: 0 },
             { transform: `rotate(${ang}deg) scaleY(1)`, opacity: 1, offset: .45 },
             { transform: `rotate(${ang}deg) scaleY(.2)`, opacity: 0 }], { duration: 120 });
}

function strikeElement() {
  if (!elementEl) return;
  const img = elementEl.firstChild;
  const deg = (kturn++ % 2 ? 8 : -8);
  img.animate([{ transform: 'rotate(0) translateY(0)' },
               { transform: `rotate(${deg}deg) translateY(-3px)` },
               { transform: 'rotate(0) translateY(0)' }], { duration: 60 });
}

export function vibrate() {
  if (!vibEl) return;
  vibEl.classList.add('up');
  clearTimeout(vibEl._up);
  vibEl._up = setTimeout(() => vibEl.classList.remove('up'), 70);
}

export function ribbon(on) {
  if (vibEl) vibEl.classList.toggle('red', on);
}

export function spinSpools() {
  spin += 4;
  for (const s of spools) s.style.transform = `rotate(${spin}deg)`;
}

// The carriage slides on a typebar machine; on an element machine the paper stays put and the
// element travels instead. {ret:true} is the carriage return: a slower, softer settle.
export function moveCarriage(col, { ret = false } = {}) {
  const el = M.MACHINE.mechanism === 'element' ? elementEl : car;
  if (!el) return;
  if (ret) {
    el.classList.add('ret');
    clearTimeout(el._ret);
    el._ret = setTimeout(() => el.classList.remove('ret'), M.MACHINE.mechanism === 'element' ? 400 : 520);
  }
  el.style.transform = M.MACHINE.mechanism === 'element'
    ? `translateX(${col * CW}px)`
    : `translateX(${-col * CW}px)`;
}

export function movePaper(lineOnPage) {
  if (sheet) sheet.style.transform = `translateY(${-lineOnPage * LH}px)`;
}

// the return lever: the swing on a return, or the short nudge when the line is full
export function leverPull(nudge = false) {
  if (!leverEl) return;
  leverEl.animate(nudge
    ? [{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(0)' }]
    : [{ transform: 'translateX(0)' }, { transform: 'translateX(18px) rotate(6deg)' }, { transform: 'translateX(0)' }],
    { duration: nudge ? 260 : 420, easing: 'ease-out' });
}

// the platen turning over: a 1px bump on the platen layer at each line feed
export function bump() {
  if (!backEl) return;
  backEl.style.transform = 'translateY(1px)';
  clearTimeout(backEl._bump);
  backEl._bump = setTimeout(() => { backEl.style.transform = 'translateY(0)'; }, 110);
}
