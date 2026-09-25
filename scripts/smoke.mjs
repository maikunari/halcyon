#!/usr/bin/env node
// Headless self test (plan §8 M3).
//
// Boots scripts/serve.mjs on 8199, loads /?selftest=1 in headless Chrome with a virtual time
// budget, and reads the verdict out of <html data-selftest="…">. It also fails on an "Uncaught"
// line in the browser log, so `npm run smoke` covers the standard checks 2 and 4 at once.
//
//   SELFTEST PASS        exit 0
//   SELFTEST fail: step  exit 1
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from './chrome.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.SMOKE_PORT) || 8199;
const URL_ = `http://localhost:${PORT}/?selftest=1`;
const BUDGET_MS = Number(process.env.SMOKE_BUDGET) || 10000;

const chrome = findChrome();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'halcyon-smoke-'));
const server = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'inherit'],
});

// wait for the server's "Halcyon on http://localhost:8199" line before pointing a browser at it
const ready = new Promise((resolve, reject) => {
  let log = '';
  const timer = setTimeout(() => reject(new Error('the dev server did not start within 5 s')), 5000);
  server.stdout.on('data', chunk => {
    log += chunk;
    if (log.includes('Halcyon on')) { clearTimeout(timer); resolve(); }
  });
  server.on('exit', code => { clearTimeout(timer); reject(new Error(`the dev server exited with code ${code}`)); });
});

try {
  await ready;

  const run = spawnSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--enable-logging=stderr',
      '--v=0',
      `--user-data-dir=${profile}`,
      `--virtual-time-budget=${BUDGET_MS}`,
      '--dump-dom',
      URL_,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  );

  const dom = run.stdout || '';
  const verdict = (dom.match(/data-selftest="([^"]*)"/) || [])[1];
  const uncaught = (run.stderr || '').split('\n').filter(line => /\bUncaught\b/.test(line));

  if (uncaught.length) {
    console.log('SELFTEST FAIL: uncaught error in the browser');
    for (const line of uncaught) console.log(`  ${line.trim()}`);
    process.exitCode = 1;
  } else if (verdict === 'pass') {
    console.log('SELFTEST PASS');
  } else {
    console.log(`SELFTEST ${verdict ? verdict : 'FAIL: no data-selftest in the DOM'}`);
    process.exitCode = 1;
  }
} catch (err) {
  console.error(`smoke: ${err.message}`);
  process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
  fs.rmSync(profile, { recursive: true, force: true });
}
