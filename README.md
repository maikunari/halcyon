# Halcyon

A small, fun typewriter-style writing app. The default machine is the Halcyon No. 4: a
seafoam-enamel typewriter on a walnut desk that types in a real typeface, moves its
carriage, rings its margin bell, and synthesises every sound with Web Audio. Two more
machines ship alongside it — the 1940s Wayfarer Five and the 1960s Orbit 72 Electric (a
golf-ball machine: the sheet stays put and the type element travels) — each one a folder of
art plus a manifest under `site/art/machines/`.

`reference/typewriter-original.html` is the original single-page prototype this app grows
from. It is kept as a read-only reference: **do not modify it.** `site/index.html` is the
deploy entry point and starts life as a verbatim copy of that prototype.

Plain HTML, CSS and native ES modules. No framework, no bundler, no build step, and no npm
dependencies — what you edit is what ships.

## Run

```sh
npm start                 # serves site/ on http://localhost:8124
PORT=9000 npm start       # different port
```

ES modules do not load over `file://`, so always use `npm start` rather than opening
`site/index.html` directly.

## Test

```sh
npm test                  # node --test (pure logic modules)
npm run art:check         # validates every art file a machine manifest references
npm run smoke             # headless-Chromium self test (from M3)
```

Useful URLs while the app runs:

- `http://localhost:8124/?machine=orbit#fast` — boot a specific machine (`wayfarer`, `orbit`, `halcyon`; the Halcyon is the default). `#fast` types the first-run demo letter at 50× speed (the demo itself is M9's; until then the app opens your last sheet).
- `http://localhost:8124/?selftest=1` — run the browser-side assertions (word wrap, backspace, the page turn, and the document store) and write the verdict to `<html data-selftest="pass|fail: <step>">`. `npm run smoke` is this, headless, on an in-memory store.
- `http://localhost:8124/?debug=art` — outlines every art layer and key, marks the strike point and spool centres, and prints the pointer position in stage coordinates. The demo is off and the sheet stays blank, so the composition holds still.
- `http://localhost:8124/?grid` — a 20 px stage grid over the machine, for tuning manifest numbers.

When the captain drops final art in `site/art/machines/<id>/<name>.svg` it is picked up with no
code change; align it by editing the numbers in that machine's manifest and checking them with
`?grid` / `?debug=art`.

Screenshots (needs Chromium or Chrome; `CHROME=/path/to/chrome` overrides the binary):

```sh
npm start &
npm run shot -- "http://localhost:8124/#fast" docs/shot.png 1440 900 30000
```

Reference renders of the original prototype live in `docs/reference-desktop.png`
(1440×900) and `docs/reference-mobile.png` (390×844).

## Deploy

The deploy root is `site/`. Publish that folder to any static host — no build step, no
server-side code. All URLs inside `site/` are relative (never leading `/`), so it also works
from a sub-path such as a GitHub Pages project site.

## Typing

`site/src/typist.js` owns the text, the cursor and every edit. The hidden `<textarea id="capture">`
is the only door real typing comes through (`beforeinput` / `compositionend` / `paste`); the
on-screen keys, the spacebar, the return lever, the demo and the selftest all call
`typist.apply(op)` as well, so there is exactly one code path that changes the document.

`layout.js` wraps the text, `jitter.js` gives each glyph its fixed wobble (keyed off the
document id, so nothing already on the page ever moves), `sheet.js` renders the current page,
and `demo.js` types the first-run letter through the same `apply`.

## Sheets

Every sheet you type on is a document in `site/src/store.js`, kept in `localStorage` under
`halcyon:v1:*` (`doc:<id>`, `index`, `settings`). Typing autosaves 400 ms after you stop, and
again when the tab is hidden or closed, so a reload comes back to the same text, the same page
and the same column. The **Folio** button (or the drawer's rows) opens the list of sheets: open
one, rename it in place — the header title renames too — or throw one away behind a confirm
dialog. "New sheet" rolls a fresh one in.

`store.js` is pure and storage is injected: `localStorage` in the browser, a Map shim in
`tests/store.test.js` and in `?selftest=1`. A storage failure is reported, never thrown — a full
`localStorage` says so under the title instead of losing the text.

## Layout

```
site/          deploy root (index.html, styles/, src/, art/)
  art/         placeholder/ (the fallback set) and machines/<id>/ (manifest.js + final art)
  src/ui/      folio.js (the sheet drawer); more panels arrive with later milestones
reference/     the original prototype, read-only
scripts/       serve.mjs (dev server), shot.mjs (screenshots), smoke.mjs (self test),
               art-check.mjs, chrome.mjs (finding a browser)
tests/         node --test suites for the pure modules
  docs/          reference screenshots
```

Dev requirements: Node ≥ 20, and Chromium or Chrome for the screenshot and smoke scripts.
