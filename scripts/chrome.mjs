// Finding a Chrome/Chromium binary. Shared by scripts/shot.mjs and scripts/smoke.mjs.
// `CHROME=/path/to/chrome` overrides the search.
import { accessSync, constants, existsSync } from 'node:fs';
import path from 'node:path';

const CANDIDATES = ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome'];

export function findChrome() {
  const explicit = process.env.CHROME;
  if (explicit) {
    if (existsSync(explicit)) return explicit;
    console.error(`CHROME is set to ${explicit} but that file does not exist.`);
    process.exit(2);
  }
  for (const name of CANDIDATES) {
    const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    for (const dir of dirs) {
      const candidate = path.join(dir, name);
      try {
        accessSync(candidate, constants.X_OK);
        return candidate;
      } catch {
        /* keep looking */
      }
    }
  }
  console.error(
    `No Chrome or Chromium found. Looked for: ${CANDIDATES.join(', ')} on PATH.\n` +
      'Install one, or set CHROME=/path/to/chrome.'
  );
  process.exit(2);
}
