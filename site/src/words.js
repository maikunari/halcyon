// Word count, auto title and slug (plan §5.3).
// Pure. No window, no document — tests/words.test.js imports it directly.

/** Words, by the writer's definition: runs of non-whitespace. */
export function countWords(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

/** The first line with something on it, trimmed to 40 characters. Used while `titleAuto`. */
export function autoTitle(text) {
  const line = text.split('\n').find(l => l.trim().length);
  if (!line) return 'Untitled sheet';
  const t = line.trim();
  return t.length > 40 ? t.slice(0, 40) + '…' : t;
}

/** A file-name-safe version of a title. Never empty. */
export function slug(title) {
  const s = String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '');
  return s || 'halcyon-sheet';
}
