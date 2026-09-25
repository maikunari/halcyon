// Deterministic glyph jitter (plan §5.6): every character gets a fixed wobble, so glyphs never
// change shape as more text is typed. The only input is the document id and the character's
// index in the text — nothing here is random at runtime.
//
// Pure. No window, no document — tests/jitter.test.js imports it directly.

/** FNV-1a over the code points of `s`. The document seed. */
export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}

/** A tiny seeded PRNG. Same seed, same stream, forever. */
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// characters that sit on the shifted half of the keyboard, for the lift they get on paper
const SHIFTED_CHARS = '!"#$%&\'()*:?_';

/**
 * The look of one glyph.
 * @returns {{dx: number, dy: number, rot: number, alpha: number, blur: number, mask: number|null}}
 *   `mask` is a gradient angle in degrees for the patchy ink mask, or null for a clean strike.
 */
export function glyphStyle(docSeed, i, ch) {
  const r = mulberry32((docSeed ^ Math.imul(i + 1, 2654435761)) >>> 0);
  const rnd = (a, b) => a + r() * (b - a);
  const shifted = ch !== ch.toLowerCase() || SHIFTED_CHARS.includes(ch);
  const dx = rnd(-.5, .5), dy = rnd(-.7, .7) + (shifted ? -.9 : 0), rot = rnd(-2.2, 2.2);
  const alpha = Math.min(1, rnd(.6, .95) * rnd(.85, 1.08)), blur = rnd(.3, .9);
  const mask = r() < .08 ? rnd(0, 360) : null;   // angle for the patchy mask, or null
  return { dx, dy, rot, alpha, blur, mask };
}
