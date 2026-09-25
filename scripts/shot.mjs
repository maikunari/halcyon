// Headless screenshot helper (zero dependencies).
// Usage: npm run shot -- <url> <out.png> [width=1440] [height=900] [budgetMs=8000]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CANDIDATES = ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome'];

function findChrome() {
  const explicit = process.env.CHROME;
  if (explicit) {
    if (fs.existsSync(explicit)) return explicit;
    console.error(`CHROME is set to ${explicit} but that file does not exist.`);
    process.exit(2);
  }
  for (const name of CANDIDATES) {
    const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    for (const dir of dirs) {
      const candidate = path.join(dir, name);
      try {
        fs.accessSync(candidate, fs.constants.X_OK);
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

const [url, out, w = '1440', h = '900', budget = '8000'] = process.argv.slice(2);
if (!url || !out) {
  console.error('Usage: node scripts/shot.mjs <url> <out.png> [width=1440] [height=900] [budgetMs=8000]');
  process.exit(2);
}

const chrome = findChrome();
const outPath = path.resolve(out);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'halcyon-shot-'));

try {
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      `--user-data-dir=${profile}`,
      `--window-size=${w},${h}`,
      `--virtual-time-budget=${budget}`,
      `--screenshot=${outPath}`,
      url,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] }
  );
  console.log(`${outPath} (${w}x${h})`);
} catch (err) {
  console.error(`Screenshot failed: ${err.message}`);
  process.exit(1);
} finally {
  fs.rmSync(profile, { recursive: true, force: true });
}
