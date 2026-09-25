// Deterministic glyph jitter (plan §5.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashString, mulberry32, glyphStyle } from '../site/src/jitter.js';

test('hashString is stable and spreads small changes', () => {
  assert.equal(hashString('scratch'), hashString('scratch'));
  assert.notEqual(hashString('scratch'), hashString('scratcH'));
  assert.notEqual(hashString('doc-1'), hashString('doc-2'));
  assert.equal(hashString(''), 2166136261);
});

test('mulberry32 gives the same stream for the same seed', () => {
  const a = mulberry32(42), b = mulberry32(42);
  for (let i = 0; i < 50; i++) assert.equal(a(), b());
  for (let i = 0; i < 50; i++) {
    const v = mulberry32(7)();
    assert.ok(v >= 0 && v < 1);
  }
});

test('the same glyph always looks the same — typing more never moves what is on the sheet', () => {
  const seed = hashString('scratch');
  for (let i = 0; i < 200; i++) {
    assert.deepEqual(glyphStyle(seed, i, 'e'), glyphStyle(seed, i, 'e'));
  }
});

test('different positions, characters and documents get different styles', () => {
  const seed = hashString('scratch');
  assert.notDeepEqual(glyphStyle(seed, 3, 'e'), glyphStyle(seed, 4, 'e'));
  assert.notDeepEqual(glyphStyle(seed, 3, 'e'), glyphStyle(hashString('other'), 3, 'e'));
});

test('every value stays inside its range over 2000 samples', () => {
  const seed = hashString('scratch');
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,;:!?';
  let masks = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const ch = chars[i % chars.length];
    const s = glyphStyle(seed, i, ch);
    assert.ok(s.dx >= -.5 && s.dx <= .5, `dx ${s.dx}`);
    assert.ok(s.dy >= -.7 - .9 && s.dy <= .7, `dy ${s.dy}`);
    assert.ok(s.rot >= -2.2 && s.rot <= 2.2, `rot ${s.rot}`);
    assert.ok(s.alpha > 0 && s.alpha <= 1, `alpha ${s.alpha}`);
    assert.ok(s.blur >= .3 && s.blur <= .9, `blur ${s.blur}`);
    assert.ok(s.mask === null || (s.mask >= 0 && s.mask < 360), `mask ${s.mask}`);
    if (s.mask !== null) masks++;
  }
  const rate = masks / N;
  assert.ok(rate > .05 && rate < .11, `mask rate ${rate}`);
});

test('shifted characters sit higher on the paper than their unshifted twins', () => {
  const seed = hashString('scratch');
  // same seed and index: only the `shifted` lift differs between '1' and '!'
  const plain = glyphStyle(seed, 7, '1'), lifted = glyphStyle(seed, 7, '!');
  assert.equal(lifted.dy, plain.dy - .9);
  assert.equal(glyphStyle(seed, 7, 'A').dy, glyphStyle(seed, 7, 'a').dy - .9);
});
