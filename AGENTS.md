# Project agent memory

This file is the project's committed home for project-intrinsic agent knowledge: build, test, release, architecture, and sharp-edge notes that should travel with the code.

## Stack and hard constraints

- Plain HTML + CSS + native ES modules. **No npm dependencies, frameworks, bundlers, TypeScript, or build step** — `package.json` has scripts only. What you edit is what ships.
- Deploy root is `site/`; publish that folder to any static host. All URLs inside `site/` must be relative (`src/…`, `art/…`), never leading `/`, so it also works under a sub-path.
- `reference/typewriter-original.html` is **read-only** (do not modify). `site/index.html` was seeded as a verbatim copy of it and diverges from there. Since M1 it carries no inline CSS or JS: styles live in `site/styles/app.css`, wiring in `site/src/main.js` (loaded as `<script type="module" src="src/main.js">`).
- `npm start` is required to run the app: ES modules do not load over `file://`.
- `site/src/sound.js` owns the AudioContext and a master `GainNode` and exposes `wake`, `isAwake`, `isSoundOn`, `setSoundOn`, `toggleSound`, `setVolume` and the synth kit `S`; it touches `window` for the AudioContext but knows nothing about the DOM, so UI labels are painted by `main.js`.
- Pure logic modules (`layout.js`, `jitter.js`, `words.js`, `store.js`, `export.js`, `art/manifest.js`) must not touch `window`/`document`, because `node --test` imports them directly. Keep all `localStorage` access inside `store.js`.
- Geometry constants belong in `site/src/config.js` and `site/art/manifest.js` only; never hard-code coordinates elsewhere. Art is loaded through `<img>` only — never inlined or fetched.

## Commands

- `npm start` — dev server for `site/` on <http://localhost:8124> (`PORT` overrides).
- `npm test` — `node --test tests/*.test.js`.
- `npm run shot -- <url> <out.png> [w h budgetMs]` — headless screenshot; honours `CHROME`.
  Under `--virtual-time-budget` the screenshot keeps the **last painted frame**, so an animated page can be caught mid-flight: the demo letter's scroll/carriage position varies run to run. If a shot looks half-finished, take it again; the machine itself renders identically every time.
- `npm run smoke` / `npm run art:check` — added in later milestones (M3 / M2).

## Build plan

The milestone plan of record is `/home/maikunari/Projects/firstmate/data/halcyon-plan/report.md` (sections 5, 6, 8 and 9 are the binding architecture, art contract, milestones and guardrails). One milestone per PR.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
