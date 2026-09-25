# Project agent memory

This file is the project's committed home for project-intrinsic agent knowledge: build, test, release, architecture, and sharp-edge notes that should travel with the code.

## Stack and hard constraints

- Plain HTML + CSS + native ES modules. **No npm dependencies, frameworks, bundlers, TypeScript, or build step** — `package.json` has scripts only. What you edit is what ships.
- Deploy root is `site/`; publish that folder to any static host. All URLs inside `site/` must be relative (`src/…`, `art/…`), never leading `/`, so it also works under a sub-path.
- `reference/typewriter-original.html` is **read-only** (do not modify). `site/index.html` was seeded as a verbatim copy of it and diverges from there. Since M1 it carries no inline CSS or JS: styles live in `site/styles/app.css`, wiring in `site/src/main.js` (loaded as `<script type="module" src="src/main.js">`).
- `npm start` is required to run the app: ES modules do not load over `file://`.
- `site/src/sound.js` owns the AudioContext and a master `GainNode` and exposes `wake`, `isAwake`, `isSoundOn`, `setSoundOn`, `toggleSound`, `setVolume` and the synth kit `S`; it touches `window` for the AudioContext but knows nothing about the DOM, so UI labels are painted by `main.js`.
- Pure logic modules (`layout.js`, `jitter.js`, `words.js`, `store.js`, `export.js`, `art/machines/index.js`, `art/machines/*/manifest.js`, `art/desks/index.js`) must not touch `window`/`document`, because `node --test` imports them directly. Keep all `localStorage` access inside `store.js`.
- Geometry constants belong in `site/src/config.js` and `site/art/machines/<id>/manifest.js` only; never hard-code coordinates elsewhere. Art is loaded through `<img>` only — never inlined or fetched.
- The machine is data-driven: `site/src/machine.js` builds `#stage` from the manifest (layer boxes, keys, wordmark, mechanism), and `main.js` only wires input, sound and the demo. `MACHINE.mechanism` is `'typebar'` (sliding carriage, flying typebar, spools, lever) or `'element'` (fixed sheet, gliding type ball); the element path no-ops the lever/spools/typebars and `moveCarriage` moves the element instead of the carriage.
- Typing has exactly one code path: `site/src/typist.js` owns `{ doc, text, layout, cursor, bellLine, busy }` and `apply(op)`; the hidden `<textarea id="capture">` (beforeinput / compositionend / paste), the on-screen keys, the spacebar, the return lever, `demo.js` and `selftest.js` all call it. Effects are skipped while `busy` (a page turn in flight); the text still updates. `onChange` fires after every render — M4's autosave hangs on it, M5's stats plate will too.
- Documents are `store.js`'s (M4): `createStore(storage, { now, makeId })` over an injected Storage (`localStorage` in the browser, `memoryStorage()` in tests and `?selftest=1`), keys `halcyon:v1:doc:<id>|index|settings`, and every failure returns `{ ok:false, error:'quota'|'unknown' }` instead of throwing. `main.js` owns the autosave: debounce `SAVE_DEBOUNCE_MS` on `onChange`, flush on `visibilitychange`/`pagehide` and before switching sheets. `SCRATCH_ID`/`DEMO_ID` sheets are never saved.
- `typist.load(doc, { feed })` is how a sheet is opened (text, last page, carriage at the cursor); `main.js`'s `openDoc` wraps it with `setCurrentId` and the Folio repaint. When the current sheet is deleted, `typist.state.doc` is nulled *before* the next sheet opens, or the flush would write the deleted document straight back.
- `site/src/ui/folio.js` is the sheet drawer plus the header title (inline rename, `inlineRename`): it reads the store and calls back into `main.js` for open/new/rename/delete. It holds no document state.
- The machine and desk pickers are `site/src/ui/settings.js` (two `<select>`s in the `.ctl` area) and the choices are `settings.machine` / `settings.desk`, which `store.js` defaults to `DEFAULT_MACHINE` / `DEFAULT_DESK`; the two are independent. `main.js`'s `setMachine` re-imports the manifest and calls `buildMachine`, which keeps `#carriage`/`#clip`/`#sheet`/`#txt` — the document, the page and the cursor survive — then re-renders and puts the carriage or element back at the cursor. `buildMachine` clears the carriage transform on every build, because an element machine never moves it. Stage input is delegated from `#stage` (`.key` / `.spacebar` / `.lever`), so a machine swap needs no re-wiring.
- The M3 demo is **not started** at boot in M4: the plan defers the first-run performance to M9, so boot opens the current (or most recent, or a new blank) sheet. `demo.js` and its `#fast` timing are still wired for M9 to switch back on.
- `layout.js` (wrap), `jitter.js` (per-glyph wobble keyed off `doc.id`, so glyphs never move once typed), `words.js` and `sheet.js` (renders the current page only) are the M3 document model. `COLS` never blocks: `layout` wraps.
- Art resolves per file: `art/machines/<id>/<name>.svg`, falling back once via `onerror` to `art/placeholder/<name>.svg`. All three machines ship final art now, so nothing resolves to the placeholder set; it stays as the fallback. Align art by editing manifest numbers, checked with `?debug=art` (boxes, dots, pointer readout) and `?grid` (20 px stage grid). `?machine=<id>` and `?desk=<id>` boot a machine/desk for that load only (they never write settings back). Both tuning modes boot an empty scratch sheet with no demo, so the composition holds still.
- Generated art must be normalised before it enters `site/`: every image model returns a square canvas and often a background rect. `npm run art:fit -- in.svg out.svg [--stretch W H]` (`scripts/fit-art.mjs`, dev tooling, shells out to `rsvg-convert` + `magick`) strips the rect, crops the viewBox to the drawn pixels and adds `preserveAspectRatio="none"` when stretching a strip. `art-check` treats a file that declares `preserveAspectRatio="none"` as deliberately fitted and skips its aspect warning; the two `keycap-wide` warnings are the cap art being a little wider than the key box (the keycap is always drawn into the key box by CSS).
- The desk is a photograph, not CSS: `site/art/desks/index.js` lists the three WebPs and the default (`walnut`), `site/src/ui/desk.js` cross-fades two `.plate` layers inside `#desk`, and the prototype's CSS walnut texture stays under them as the fallback. The prototype's CSS props (pencil, envelope, coffee ring) are gone — the photographs carry their own — and `.art.body` carries the contact `drop-shadow` that seats the machine on the wood.

## Commands

- `npm start` — dev server for `site/` on <http://localhost:8124> (`PORT` overrides).
- `npm test` — `node --test tests/*.test.js`.
- `npm run shot -- <url> <out.png> [w h budgetMs]` — headless screenshot; honours `CHROME`.
  Under `--virtual-time-budget` the screenshot keeps the **last painted frame**, so an animated page can be caught mid-flight: the demo letter's scroll/carriage position varies run to run. If a shot looks half-finished, take it again; the machine itself renders identically every time.
- `npm run art:check` — validates every art file a manifest references (final or placeholder) plus the three desk WebPs: viewBox, aspect vs box, no `<script>`/handlers/`<text>`, no full-canvas background rect. Only ERROR fails; WARN is expected only while placeholders stand in for final art.
- `npm run smoke` — headless Chromium loads `/?selftest=1`, prints `SELFTEST PASS` and exits 0; it also fails on an `Uncaught` line in the browser log. The selftest types through `typist.apply` and drives the store through `main.js`'s own `openDoc`/`deleteDoc`, so it covers wrap, backspace, the page turn, autosave, sheet switching and the two pickers (text, document, cursor and page survive every machine swap). If it reports a step, run `npm start` and open `/?selftest=1` to see the failing assertion in the console.
- `?selftest=1` needs a real browser: `#capture` is the only input door, so nothing can be driven from Node. Screenshots of *typed* states need real key events (`chrome-devtools-axi type`, which goes through `beforeinput`); `--dump-dom` / `--screenshot` alone can only catch a mid-flight animation, and the demo's `Math.random()` timings vary run to run.
- The dev server is on 8124 by default, which other checkouts on this machine may already hold; use `PORT=… npm start` and pass the matching URL to `npm run shot` rather than assuming 8124 is yours.

## Build plan

The milestone plan of record is `/home/maikunari/Projects/firstmate/data/halcyon-plan/report.md` (sections 5, 6, 8 and 9 are the binding architecture, art contract, milestones and guardrails). One milestone per PR.

M0–M4 are merged. The MVP finish (final art for all three machines, the three desks, and the machine/desk pickers) landed on top of M4 ahead of its plan slot; the art study it drew from is `data/halcyon-machines-art/report.md`. M5–M9 (stats plate, export buttons, sound flavour, first-run demo, service worker) are still open.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
