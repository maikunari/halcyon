// Word wrap (plan §5.4). The table below is the lab output at cols = 10, reproduced verbatim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layout } from '../site/src/layout.js';

const COLORS = 10;

// join each line's characters, so the vectors read like the plan's table
const wrap = (text, cols = COLORS) => {
  const { lines, cursor } = layout(text, cols);
  return { lines: lines.map(l => l.map(g => g.ch).join('')), cursor };
};

const VECTORS = [
  ['', ['', ], [0, 0]],
  ['hello', ['hello'], [0, 5]],
  ['hello world', ['hello', 'world'], [1, 5]],
  ['hello worl', ['hello worl'], [0, 10]],
  ['aaaaaaaaaab', ['aaaaaaaaaa', 'b'], [1, 1]],
  ['aaaaaaaaaa ', ['aaaaaaaaaa', ''], [1, 0]],
  ['aaaaaaaaaa  b', ['aaaaaaaaaa', ' b'], [1, 2]],
  ['one\ntwo', ['one', 'two'], [1, 3]],
  ['one\n', ['one', ''], [1, 0]],
  ['the quick brown fox', ['the quick', 'brown fox'], [1, 9]],
  ['     indented', ['     inden', 'ted'], [1, 3]],
  ['abc defghijklmnop', ['abc', 'defghijklm', 'nop'], [2, 3]],
];

for (const [text, lines, cursor] of VECTORS) {
  test(`layout(${JSON.stringify(text)}) at ${COLORS} columns`, () => {
    assert.deepEqual(wrap(text), { lines, cursor: { line: cursor[0], col: cursor[1] } });
  });
}

test('the empty text is one empty line with the cursor at the start', () => {
  assert.deepEqual(wrap(''), { lines: [''], cursor: { line: 0, col: 0 } });
});

test('the cursor column is the length of the last line', () => {
  for (const [text] of VECTORS) {
    const { lines, cursor } = wrap(text);
    assert.equal(cursor.line, lines.length - 1);
    assert.equal(cursor.col, lines[lines.length - 1].length);
  }
});

test('every line is at most cols characters wide', () => {
  const text = 'the quick brown fox jumps over the lazy dog and then some more words to be sure';
  for (const cols of [10, 20, 46]) {
    for (const line of layout(text, cols).lines) assert.ok(line.length <= cols, `${line.length} > ${cols}`);
  }
});

test('glyphs carry the index of their character in the text, so jitter is stable', () => {
  const text = 'one two\nthree';
  const { lines } = layout(text, 46);
  const flat = lines.flat();
  // the newline is not a glyph: it moves the carriage, it does not print
  assert.equal(flat.map(g => g.ch).join(''), text.replace(/\n/g, ''));
  const indices = [...text].flatMap((ch, i) => (ch === '\n' ? [] : [i]));
  assert.deepEqual(flat.map(g => g.i), indices);
});

test('page arithmetic: the page and the line on it come from the cursor (plan §5.4)', () => {
  const LPP = 26;
  const pageOf = line => Math.floor(line / LPP);
  assert.equal(pageOf(0), 0);
  assert.equal(pageOf(25), 0);
  assert.equal(pageOf(26), 1);
  assert.equal(26 % LPP, 0);
  assert.equal(27 % LPP, 1);
});

test('cols = 46 is the width the app uses', () => {
  const { cursor } = layout('x'.repeat(47), 46);
  assert.deepEqual(cursor, { line: 1, col: 1 });
});
