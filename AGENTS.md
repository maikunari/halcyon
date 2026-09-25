# Project agent memory

This file is the project's committed home for project-intrinsic agent knowledge: build, test, release, architecture, and sharp-edge notes that should travel with the code.

## Stack and hard constraints

- Plain HTML + CSS + native ES modules. **No npm dependencies, frameworks, bundlers, TypeScript, or build step** — `package.json` has scripts only. What you edit is what ships.
- Deploy root is `site/`; publish that folder to any static host. All URLs inside `site/` must be relative (`src/…`, `art/…`), never leading `/`, so it also works under a sub-path.
- `reference/typewriter-original.html` is **read-only** (do not modify). `site/index.html` was seeded as a verbatim copy of it and diverges from there. Since M1 it carries no inline CSS or JS: styles live in `site/styles/app.css`, wiring in `site/src/main.js` (loaded as `<script type="module" src="src/main.js">`).
- `npm start` is required to run the app: ES modules do not load over `file://`.
- `site/src/sound.js` owns the AudioContext and a master `GainNode` and exposes `wake`, `isAwake`, `isSoundOn`, `setSoundOn`, `toggleSound`, `setVolume` and the synth kit `S`; it touches `window` for the AudioContext but knows nothing about the DOM, so UI labels are painted by `main.js`.
- Pure logic modules (`layout.js`, `jitter.js`, `words.js`, `store.js`, `export.js`, `art/machines/index.js`, `art/machines/*/manifest.js`) must not touch `window`/`document`, because `node --test` imports them directly. Keep all `localStorage` access inside `store.js`.
- Geometry constants belong in `site/src/config.js` and `site/art/machines/<id>/manifest.js` only; never hard-code coordinates elsewhere. Art is loaded through `<img>` only — never inlined or fetched.
- The machine is data-driven: `site/src/machine.js` builds `#stage` from the manifest (layer boxes, keys, wordmark, mechanism), and `main.js` only wires input, sound and the demo. `MACHINE.mechanism` is `'typebar'` (sliding carriage, flying typebar, spools, lever) or `'element'` (fixed sheet, gliding type ball); the element path no-ops the lever/spools/typebars and `moveCarriage` moves the element instead of the carriage.
- Typing has exactly one code path: `site/src/typist.js` owns `{ doc, text, layout, cursor, bellLine, busy }` and `apply(op)`; the hidden `<textarea id="capture">` (beforeinput / compositionend / paste), the on-screen keys, the spacebar, the return lever, `demo.js` and `selftest.js` all call it. Effects are skipped while `busy` (a page turn in flight); the text still updates. `onChange` is the seam M4 autosave and M5 stats attach to.
- `layout.js` (wrap), `jitter.js` (per-glyph wobble keyed off `doc.id`, so glyphs never move once typed), `words.js` and `sheet.js` (renders the current page only) are the M3 document model. `COLS` never blocks: `layout` wraps.
- Art resolves per file: `art/machines/<id>/<name>.svg`, falling back once via `onerror` to `art/placeholder/<name>.svg`. Dropping final art in needs no code change; align it by editing manifest numbers, checked with `?debug=art` (boxes, dots, pointer readout) and `?grid` (20 px stage grid). `?machine=<id>` picks a machine (default `DEFAULT_MACHINE` in `site/art/machines/index.js`). Both tuning modes disable the demo so the composition holds still.

## Commands

- `npm start` — dev server for `site/` on <http://localhost:8124> (`PORT` overrides).
- `npm test` — `node --test tests/*.test.js`.
- `npm run shot -- <url> <out.png> [w h budgetMs]` — headless screenshot; honours `CHROME`.
  Under `--virtual-time-budget` the screenshot keeps the **last painted frame**, so an animated page can be caught mid-flight: the demo letter's scroll/carriage position varies run to run. If a shot looks half-finished, take it again; the machine itself renders identically every time.
- `npm run art:check` — validates every art file a manifest references (final or placeholder): viewBox, aspect vs box, no `<script>`/handlers/`<text>`, no full-canvas background rect. WARN is expected while placeholders stand in for final art; only ERROR fails.
- `npm run smoke` — headless Chromium loads `/?selftest=1`, prints `SELFTEST PASS` and exits 0; it also fails on an `Uncaught` line in the browser log. The selftest types through `typist.apply`, so it covers wrap, backspace and the page turn. If it reports a step, run `npm start` and open `/?selftest=1` to see the failing assertion in the console.
- `?selftest=1` needs a real browser: `#capture` is the only input door, so nothing can be driven from Node. Screenshots of *typed* states need real key events (`chrome-devtools-axi type`, which goes through `beforeinput`); `--dump-dom` / `--screenshot` alone can only catch the demo mid-flight, and its `Math.random()` timings vary run to run.
- The dev server is on 8124 by default, which other checkouts on this machine may already hold; use `PORT=… npm start` and pass the matching URL to `npm run shot` rather than assuming 8124 is yours.

## Build plan

The milestone plan of record is `/home/maikunari/Projects/firstmate/data/halcyon-plan/report.md` (sections 5, 6, 8 and 9 are the binding architecture, art contract, milestones and guardrails). One milestone per PR.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
