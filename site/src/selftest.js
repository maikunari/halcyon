// ?selftest=1: the browser-side assertions `npm run smoke` reads out of the DOM (plan §8 M3).
// Dynamically imported by main.js, so a normal load never pays for it.
//
// Every step types through typist.apply — the same door a keystroke uses — and waits 50 ms so
// layout, render and any page turn have landed before the next assertion. The result is written
// to <html data-selftest="pass|fail: <step>">, which is all scripts/smoke.mjs needs.
import { COLS, LPP } from './config.js';

const wait = ms => new Promise(r => setTimeout(r, ms));

const eq = (actual, expected, what) => {
  if (actual !== expected) throw new Error(`${what}: expected ${expected}, got ${actual}`);
};

/** @param {{typist: object}} deps */
export async function run({ typist }) {
  const root = document.documentElement;
  const txt = document.getElementById('txt');
  const glyphs = () => txt.querySelectorAll('i').length;
  const linesOnPage = () => new Set([...txt.querySelectorAll('i')].map(el => el.style.top)).size;

  const steps = [
    ['text', async () => {
      await typist.apply({ type: 'text', data: 'Hello world' });
      eq(glyphs(), 10, 'a space leaves no glyph');
    }],

    ['backspace', async () => {
      await typist.apply({ type: 'backspace' });
      eq(glyphs(), 9, 'backspace takes one glyph off the sheet');
      eq(typist.state.text, 'Hello worl', 'backspace takes one character off the text');
    }],

    ['wrap', async () => {
      typist.reset();   // a clean sheet, so the column arithmetic below is the plan's, not the run's history
      for (let i = 0; i < 60; i++) await typist.apply({ type: 'text', data: 'x' });
      eq(typist.state.cursor.line, 1, `a 60-character word wraps at ${COLS} columns`);
      eq(typist.state.cursor.col, 60 - COLS, 'the wrapped remainder is on the second line');
    }],

    ['page', async () => {
      await typist.apply({ type: 'paste', data: 'line\n'.repeat(30) });
      eq(Math.floor(typist.state.cursor.line / LPP), 1, `line ${typist.state.cursor.line} is on page 2`);
      if (linesOnPage() > LPP) throw new Error(`#txt shows ${linesOnPage()} lines, more than ${LPP}`);
    }],
  ];

  for (const [name, step] of steps) {
    await wait(50);
    try {
      await step();
    } catch (err) {
      root.dataset.selftest = `fail: ${name}`;
      console.error(`selftest failed at "${name}": ${err.message}`);
      return;
    }
  }
  root.dataset.selftest = 'pass';
}
