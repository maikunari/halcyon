// Word count, auto title and slug (plan §5.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { countWords, autoTitle, slug } from '../site/src/words.js';

test('countWords counts runs of non-whitespace', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  hello   world \n'), 2);
  assert.equal(countWords("don't stop"), 2);
  assert.equal(countWords('a—b'), 1);
  assert.equal(countWords('\n\n\t  '), 0);
  assert.equal(countWords('one\ntwo\nthree'), 3);
});

test('autoTitle is the first line with something on it, trimmed', () => {
  assert.equal(autoTitle('\n\n  Dear M,\nx'), 'Dear M,');
  assert.equal(autoTitle(''), 'Untitled sheet');
  assert.equal(autoTitle('   \n\t\n  '), 'Untitled sheet');
  assert.equal(autoTitle('The kettle has gone cold'), 'The kettle has gone cold');
});

test('autoTitle cuts at 40 characters with an ellipsis', () => {
  const long = 'a'.repeat(50);
  assert.equal(autoTitle(long), 'a'.repeat(40) + '…');
  assert.equal(autoTitle('b'.repeat(40)), 'b'.repeat(40));
  assert.equal(autoTitle('c'.repeat(41)), 'c'.repeat(40) + '…');
});

test('slug is lower case, hyphenated and never empty', () => {
  assert.equal(slug('The Kettle!  Cold'), 'the-kettle-cold');
  assert.equal(slug('!!!'), 'halcyon-sheet');
  assert.equal(slug(''), 'halcyon-sheet');
  assert.equal(slug('  42 Rue  de la Paix  '), '42-rue-de-la-paix');
  assert.ok(slug('x'.repeat(80)).length <= 50);
  assert.equal(slug('- a - b -'), 'a-b');
});
