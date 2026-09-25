// Word wrap: text in, lines plus a cursor out (plan §5.4, validated in the lab).
//
// Pure. No window, no document, no DOM — tests/layout.test.js imports it directly.
//
// The rules, exactly:
//   - '\n' always starts a new line, even when the current one is empty.
//   - a space at a full line is dropped and starts the next line.
//   - a word that would overrun the line moves down whole, to the last space on the line.
//   - a word longer than the line is broken hard at the column edge.
// Layout runs over the whole text on every change: O(n), and fine for novella length.

/**
 * Wrap `text` into lines of at most `cols` characters.
 * @returns {{lines: Array<Array<{ch: string, i: number}>>, cursor: {line: number, col: number}}}
 *   `i` is the index of the character in `text`, so glyph styling can be keyed off it.
 */
export function layout(text, cols) {
  const lines = [[]];
  let cur = lines[0];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') { cur = []; lines.push(cur); continue; }
    if (ch === ' ') {
      if (cur.length >= cols) { cur = []; lines.push(cur); continue; } // space at a full line = break, dropped
      cur.push({ ch, i }); continue;
    }
    if (cur.length >= cols) {
      let k = -1;
      for (let j = cur.length - 1; j >= 0; j--) if (cur[j].ch === ' ') { k = j; break; }
      const hasWordBefore = k > 0 && cur.slice(0, k).some(g => g.ch !== ' ');
      if (hasWordBefore) { const moved = cur.slice(k + 1); cur.length = k; cur = moved; lines.push(cur); }
      else { cur = []; lines.push(cur); }                                // hard break long word
    }
    cur.push({ ch, i });
  }
  const last = lines.length - 1;
  return { lines, cursor: { line: last, col: lines[last].length } };
}
