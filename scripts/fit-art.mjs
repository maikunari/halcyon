#!/usr/bin/env node
// Normalise a generated SVG for the art contract (art study §3.1, §5.6).
//
// Every image model returns its drawing on a square canvas (quiver: always 0 0 80 80, whatever
// size you asked for) and about 40% of outputs start with a background <rect>. This script
// strips a full-canvas background rect, crops the viewBox to the drawn pixels, and optionally
// stretches to a target aspect with preserveAspectRatio="none" — which is what the long strips
// (platen, paper bail, spacebar) need, since a horizontal stretch there is harmless.
//
//   node scripts/fit-art.mjs in.svg out.svg [--stretch W H] [--size W H] [--pad N] [--strip-first] [--keep-bg]
//
// Dev tooling only: it is never imported by site/ and never runs at build or page load. It shells
// out to `rsvg-convert` and ImageMagick's `magick`. A one-time crop in any vector editor does the
// same job. `npm run art:check` is what validates the result.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const a = process.argv.slice(2);
const [inp, out] = a;
const opt = (k, n = 1) => { const i = a.indexOf(k); return i < 0 ? null : a.slice(i + 1, i + 1 + n).map(Number); };
const stretch = opt('--stretch', 2), size = opt('--size', 2), pad = (opt('--pad') || [0])[0];

if (!inp || !out) {
  console.error('usage: node scripts/fit-art.mjs in.svg out.svg [--stretch W H] [--size W H] [--pad N] [--strip-first] [--keep-bg]');
  process.exit(2);
}

let svg = fs.readFileSync(inp, 'utf8');

const vbMatch = svg.match(/viewBox="([^"]+)"/);
if (!vbMatch) {
  console.error('fit-art: the input has no viewBox; nothing to crop against');
  process.exit(1);
}
const vb = vbMatch[1].split(/[\s,]+/).map(Number);

if (!a.includes('--keep-bg')) {
  // first drawn element after </defs> (or after the root tag when there is no defs)
  const start = svg.includes('</defs>') ? svg.indexOf('</defs>') + 7 : svg.indexOf('>', svg.indexOf('<svg')) + 1;
  const rest = svg.slice(start);
  const m = rest.match(/^\s*(<!--[\s\S]*?-->\s*)*(<rect\b[^>]*\/>)/);
  if (m) {
    const r = m[2], num = k => +((r.match(new RegExp(`\\s${k}="([^"]+)"`)) || [])[1] ?? 0);
    if (a.includes('--strip-first') || (num('width') >= vb[2] * .9 && num('height') >= vb[3] * .9)) {
      svg = svg.slice(0, start) + rest.replace(r, '');
      console.error('stripped background rect:', r.slice(0, 90));
    }
  }
}

// crop to the drawn content: rasterise, then read the alpha bounding box off the PNG
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-'));
const K = 3000 / Math.max(vb[2], vb[3]);
fs.writeFileSync(path.join(tmp, 'a.svg'), svg);
execFileSync('rsvg-convert', ['-w', String(Math.round(vb[2] * K)), '-h', String(Math.round(vb[3] * K)), '-o', path.join(tmp, 'a.png'), path.join(tmp, 'a.svg')]);
const g = execFileSync('magick', [path.join(tmp, 'a.png'), '-alpha', 'extract', '-threshold', '4%', '-format', '%@', 'info:']).toString().trim();
const [, W, H, X, Y] = g.match(/(\d+)x(\d+)\+(\d+)\+(\d+)/).map(Number);
const nb = [vb[0] + X / K - pad, vb[1] + Y / K - pad, W / K + 2 * pad, H / K + 2 * pad].map(v => +v.toFixed(3));
const [ow, oh] = stretch || size || [nb[2], nb[3]];

svg = svg.replace(/<svg\b[^>]*>/, m => {
  let t = m.replace(/\sviewBox="[^"]*"/, ` viewBox="${nb.join(' ')}"`)
    .replace(/\swidth="[^"]*"/, ` width="${ow}"`).replace(/\sheight="[^"]*"/, ` height="${oh}"`)
    .replace(/\spreserveAspectRatio="[^"]*"/, '');
  if (stretch) t = t.replace(/>$/, ' preserveAspectRatio="none">');
  return t;
});

fs.writeFileSync(out, svg);
console.log(JSON.stringify({ out, viewBox: nb, aspect: +(nb[2] / nb[3]).toFixed(3), size: [ow, oh], stretched: !!stretch }));
