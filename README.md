# Halcyon

A small, fun typewriter-style writing app. The machine is the Halcyon No. 4: a
seafoam-enamel typewriter on a walnut desk that types in a real typeface, moves its
carriage, rings its margin bell, and synthesises every sound with Web Audio.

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
npm run smoke             # headless-Chromium self test (from M3)
npm run art:check         # validates art files against site/art/manifest.js (from M2)
```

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

## Layout

```
site/          deploy root (index.html, styles/, src/, art/)
reference/     the original prototype, read-only
scripts/       serve.mjs (dev server), shot.mjs (screenshots), smoke.mjs, art-check.mjs
tests/         node --test suites for the pure modules
docs/          reference screenshots
```

Dev requirements: Node ≥ 20, and Chromium or Chrome for the screenshot and smoke scripts.
