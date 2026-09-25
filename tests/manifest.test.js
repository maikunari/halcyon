// The art contract, machine by machine (plan §6.3/§8 M2, art study §5.1).
// Pure data only: these tests read manifests and art files, never the DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MACHINES, DEFAULT_MACHINE } from '../site/art/machines/index.js';
import { DESKS, DEFAULT_DESK } from '../site/art/desks/index.js';
import { CW } from '../site/src/config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artRoot = join(root, 'site/art');
const manifests = {};
for (const m of MACHINES) manifests[m.id] = await import(`../site/art/machines/${m.id}/manifest.js`);

const boxOk = b => b && ['x', 'y', 'w', 'h'].every(k => typeof b[k] === 'number' && Number.isFinite(b[k])) && b.w > 0 && b.h > 0;

test('the index lists every machine once and defaults to the Halcyon', () => {
  assert.deepEqual(MACHINES.map(m => m.id), ['wayfarer', 'orbit', 'halcyon']);
  assert.equal(new Set(MACHINES.map(m => m.id)).size, MACHINES.length);
  assert.ok(MACHINES.some(m => m.id === DEFAULT_MACHINE));
  assert.equal(DEFAULT_MACHINE, 'halcyon');
});

test('the desk index lists all three desks, defaults to the walnut, and every image is there', () => {
  assert.deepEqual(DESKS.map(d => d.id), ['walnut', 'mahogany', 'teak']);
  assert.equal(new Set(DESKS.map(d => d.id)).size, DESKS.length);
  assert.ok(DESKS.some(d => d.id === DEFAULT_DESK));
  assert.equal(DEFAULT_DESK, 'walnut');
  for (const d of DESKS) {
    assert.ok(d.name, `${d.id} has a name for the picker`);
    assert.ok(existsSync(join(artRoot, 'desks', `${d.id}.webp`)), `art/desks/${d.id}.webp is missing`);
  }
});

for (const entry of MACHINES) {
  const M = manifests[entry.id];

  test(`${entry.id}: the manifest agrees with the index and declares a mechanism`, () => {
    assert.equal(M.MACHINE.id, entry.id);
    assert.equal(M.MACHINE.name, entry.name);
    assert.equal(M.MACHINE.era, entry.era);
    assert.ok(['typebar', 'element'].includes(M.MACHINE.mechanism));
    assert.equal(M.STAGE.w, 820);
    assert.ok(M.STAGE.h >= 600);
  });

  test(`${entry.id}: every box is numeric and positive`, () => {
    for (const [layer, a] of Object.entries(M.ART)) assert.ok(boxOk(a.box), `${layer} box`);
    assert.ok(boxOk(M.CARRIAGE));
    for (const row of M.ROWS) assert.ok(row.d > 0 && row.pitch > 0 && Number.isFinite(row.y), `row ${row.chars}`);
    for (const k of M.WIDE_KEYS) assert.ok(k.d > 0 && Number.isFinite(k.x) && Number.isFinite(k.y), `wide key ${k.id}`);
    if (M.SPOOL) for (const s of M.SPOOL.at) assert.ok(s.r > 0 && Number.isFinite(s.cx) && Number.isFinite(s.cy), 'spool');
    if (M.ELEMENT) assert.ok(boxOk({ x: 0, y: 0, ...M.ELEMENT.box }), 'element box');
    assert.ok(boxOk(M.ART.body.box));
  });

  test(`${entry.id}: every referenced file exists as final art (not as a placeholder)`, () => {
    const names = [
      ...Object.values(M.ART).map(a => a.src),
      M.SPOOL && M.SPOOL.src,
      M.ELEMENT && M.ELEMENT.src,
      M.KEYCAP.src, M.KEYCAP.wideSrc, M.EMBLEM.src,
    ].filter(Boolean);
    for (const name of new Set(names)) {
      assert.ok(existsSync(join(artRoot, 'machines', entry.id, name)),
        `${name} is missing from art/machines/${entry.id}/ (the placeholder set is only a fallback)`);
    }
  });

  test(`${entry.id}: the keyboard has no duplicate characters`, () => {
    const chars = M.ROWS.flatMap(r => [...r.chars]);
    assert.equal(new Set(chars).size, chars.length);
    assert.equal(chars.length, 41);   // 11 + 10 + 10 + 10: the prototype's four banks
    assert.equal(new Set(M.WIDE_KEYS.map(k => k.id)).size, M.WIDE_KEYS.length);
  });

  test(`${entry.id}: the wordmark is code with a font and a position`, () => {
    assert.ok(M.WORDMARK.text.length > 1);
    assert.ok(Number.isFinite(M.WORDMARK.x) && Number.isFinite(M.WORDMARK.y));
    assert.ok(M.WORDMARK.font && M.WORDMARK.size > 0 && Array.isArray(M.WORDMARK.fill));
  });

  if (M.MACHINE.mechanism === 'typebar') {
    test(`${entry.id}: a typebar machine strikes at the centre and has a basket`, () => {
      assert.equal(M.STRIKE.x, 410);
      assert.ok(Number.isFinite(M.STRIKE.y));
      assert.ok(M.BASKET && M.BASKET.rOut > M.BASKET.rIn && M.BASKET.ry > 0);
      assert.ok(M.SPOOL, 'typebar machines have ribbon spools');
      assert.ok(M.GUIDE && M.VIBRATOR, 'typebar machines have a paper guide and a ribbon vibrator');
    });
  } else {
    test(`${entry.id}: an element machine fixes the sheet and moves the element`, () => {
      // the sheet is centred: carriage left + 120 (clip 60 + sheet 60) + half a column
      assert.equal(M.STRIKE.x0, M.CARRIAGE.x + 120 + CW / 2);
      assert.equal(M.ART.lever, undefined, 'no return lever: RETURN is a key');
      assert.ok(M.ELEMENT && M.ELEMENT.box.w > 0 && M.ELEMENT.box.h > 0);
      assert.ok(Number.isFinite(M.ELEMENT.hot.x) && Number.isFinite(M.ELEMENT.hot.y));
      assert.equal(M.BASKET, null, 'no typebars');
      assert.equal(M.SPOOL, null, 'no ribbon spools');
      assert.ok(M.WIDE_KEYS.some(k => k.id === 'return'), 'RETURN is a key');
    });
  }
}
