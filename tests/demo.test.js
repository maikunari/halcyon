// The demo letter's op queue (plan §8 M3). The timings are random, so these tests check the
// shape of the performance and, most usefully, the text it lands on: play the whole queue and
// compare with the letter read as if it had been typed straight through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LETTER, compile } from '../site/src/demo.js';

/** Walk the op queue the way typist.apply would, ignoring pauses and the visual beats. */
function play(ops) {
  let text = '';
  for (const op of ops) {
    if (op.t === 'ch') text += op.c;
    else if (op.t === 'bs') text = text.slice(0, -1);
    else if (op.t === 'newline') text += '\n';
    else if (op.t === 'lead') text += ' '.repeat(op.n);
  }
  return text;
}

/** What the letter means, read literally: the typo fixed, the x-out word struck out. */
function readLetter(src) {
  return src
    .replace(/\{(\w+)>(\w+)\}/g, '$2')
    .replace(/\[([^\]]*)\]/g, (_, word) => 'x'.repeat(word.length));
}

test('the demo types exactly the letter, with the typo fixed and the word x-ed out', () => {
  const ops = compile(LETTER);
  assert.equal(play(ops), readLetter(LETTER));
  assert.match(play(ops), /forgetting it for you/);
  assert.match(play(ops), /completely/);
  assert.match(play(ops), /left without me\./);
  assert.match(play(ops), /something xxxxxxxclever\./);
});

test('the red ribbon is gone: the demo never toggles ink', () => {
  assert.ok(!LETTER.includes('^'), 'the letter has no ^ toggle');
  for (const op of compile(LETTER)) {
    if (op.t === 'ch') assert.notEqual(op.c, '^');
  }
});

test('{a>b} backs up the whole of a and retypes b', () => {
  const ops = compile('x{a>b}y');
  assert.deepEqual(ops.map(o => o.t), ['ch', 'ch', 'pause', 'bs', 'pause', 'ch', 'ch']);
  assert.deepEqual(ops.filter(o => o.t === 'ch').map(o => o.c), ['x', 'a', 'b', 'y']);
  assert.equal(play(ops), 'xby');
});

test('[word ] types the word and its space, then backspaces them all out', () => {
  const ops = compile('[ab ]cd');
  const typed = ops.filter(o => o.t === 'ch').map(o => o.c);
  assert.deepEqual(typed.slice(0, 3), ['a', 'b', ' ']);
  assert.deepEqual(typed.slice(3), ['x', 'x', 'x', 'c', 'd']);
  assert.equal(ops.filter(o => o.t === 'bs').length, 3);
  assert.equal(play(ops), 'xxxcd');
});

test('leading spaces are typed as spaces, not jumped over', () => {
  const ops = compile('   indented');
  assert.deepEqual(ops[0], { t: 'lead', n: 3 });
  assert.deepEqual(ops[1], { t: 'pause', ms: 500 });
  assert.equal(play(ops), '   indented');
});

test('every line after the first is a return', () => {
  const ops = compile('one\ntwo\nthree');
  assert.equal(ops.filter(o => o.t === 'newline').length, 2);
  assert.equal(play(ops), 'one\ntwo\nthree');
});

test('each character gets a plausible delay', () => {
  for (const op of compile(LETTER)) {
    if (op.t === 'ch') assert.ok(op.ms >= 35, `${op.c}: ${op.ms}`);
  }
});
