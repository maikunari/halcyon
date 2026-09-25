#!/usr/bin/env node
// Validates the art files each machine manifest references (plan §6.6, looped over machines §5.1).
// Parsed with regexes on purpose: no XML dependency, no npm packages.
//
//   ERROR  file unreadable or not XML-ish; <script>, an on…= handler, or an external href
//   WARN   no viewBox; aspect off the manifest box by >3%; <text>; <image>; >300 KB;
//          a full-canvas opaque <rect> first ("looks like it has a background")
//
// A file that declares preserveAspectRatio="none" was deliberately fitted to its box aspect by
// scripts/fit-art.mjs (the long strips: platen, paper bail, spacebar), so its viewBox aspect is
// not compared to the box — that is the one warning the final art sets are allowed to skip.
//
// Exit 1 only on ERROR. WARN is expected while the placeholder set is standing in for final art.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MACHINES } from '../site/art/machines/index.js';
import { DESKS } from '../site/art/desks/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artRoot = join(root, 'site/art');

const attr = (svg, name) => {
  const m = svg.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return m ? m[1] : null;
};
const nums = s => (s || '').trim().split(/[\s,]+/).map(Number);

function parse(svg) {
  const vb = attr(svg, 'viewBox');
  let w = 0, h = 0, from = '';
  if (vb) {
    const n = nums(vb);
    if (n.length === 4 && n[2] > 0 && n[3] > 0) { w = n[2]; h = n[3]; from = `viewBox ${n.join(' ')}`; }
  }
  if (!w || !h) {
    const aw = parseFloat(attr(svg, 'width')), ah = parseFloat(attr(svg, 'height'));
    if (aw > 0 && ah > 0) { w = aw; h = ah; from = `width/height ${aw}×${ah}`; }
  }
  return { w, h, from, hasBox: w > 0 && h > 0, stretch: /preserveAspectRatio\s*=\s*"none"/i.test(svg) };
}

// the first drawn element after any <defs>…</defs>, for the "has a background" check
function firstDrawn(svg) {
  const body = svg.replace(/<defs[\s\S]*?<\/defs>/gi, '').replace(/<svg[^>]*>/i, '');
  const m = body.match(/<(rect|circle|ellipse|path|polygon|polyline|line|g|image|text)\b[^>]*>/i);
  return m ? m[0] : null;
}

function hasBackgroundRect(svg, box) {
  const first = firstDrawn(svg);
  if (!first || !/^<rect/i.test(first)) return false;
  const x = parseFloat(attr(first, 'x') ?? '0') || 0, y = parseFloat(attr(first, 'y') ?? '0') || 0;
  const w = parseFloat(attr(first, 'width') ?? '0') || 0, h = parseFloat(attr(first, 'height') ?? '0') || 0;
  if (x > .5 || y > .5 || x + w < box.w - .5 || y + h < box.h - .5) return false;
  const fill = attr(first, 'fill');
  if (fill === 'none' || /^url\(/.test(fill || '')) return false;
  for (const a of ['fill-opacity', 'opacity']) {
    const v = parseFloat(attr(first, a));
    if (!Number.isNaN(v) && v < .95) return false;
  }
  return true;
}

// every art file one manifest points at, with the box it is placed in (null = no box)
function assets(M) {
  const list = [];
  for (const [layer, a] of Object.entries(M.ART)) list.push({ name: a.src, box: a.box, layer });
  if (M.SPOOL) list.push({ name: M.SPOOL.src, box: { w: 2 * M.SPOOL.at[0].r, h: 2 * M.SPOOL.at[0].r }, layer: 'spool' });
  if (M.ELEMENT) list.push({ name: M.ELEMENT.src, box: M.ELEMENT.box, layer: 'element' });
  const K = M.KEYCAP, d = M.ROWS[0].d;
  const wideRound = M.WIDE_KEYS.some(w => w.shape === 'round');
  list.push({ name: K.src, box: { w: K.shape === 'square' ? d * (K.aspect || 1) : d, h: d }, layer: 'keycap' });
  list.push({ name: K.wideSrc, box: wideRound ? { w: d, h: d } : { w: d * (K.wideAspect || 1), h: d }, layer: 'keycap-wide' });
  list.push({ name: M.EMBLEM.src, box: null, layer: 'emblem' });
  return list;
}

function check(M, a) {
  const finalPath = join(artRoot, 'machines', M.MACHINE.id, a.name);
  const phPath = join(artRoot, 'placeholder', a.name);
  const final = existsSync(finalPath), placeholder = existsSync(phPath);
  const path = final ? finalPath : phPath;
  const where = final ? 'final' : 'placeholder';
  const warn = [];
  if (!final && !placeholder) return { where: 'MISSING', box: '-', status: 'ERROR: no file (final or placeholder)' };

  let svg = '';
  try { svg = readFileSync(path, 'utf8'); } catch { return { where, box: '-', status: 'ERROR: unreadable' }; }
  if (!/<svg/i.test(svg)) return { where, box: '-', status: 'ERROR: not an SVG' };
  if (/<script/i.test(svg)) warn.push('contains <script>');
  if (/\son[a-z]+\s*=/i.test(svg)) warn.push('has an on…= handler');
  if (/href\s*=\s*"https?:/i.test(svg)) warn.push('external href reference');
  if (/<text/i.test(svg)) warn.push('contains <text> (art should have no lettering)');
  if (/<image/i.test(svg)) warn.push('contains <image> (embedded raster)');
  const bytes = statSync(path).size;
  if (bytes > 300 * 1024) warn.push(`${Math.round(bytes / 1024)} KB (over 300 KB)`);

  const p = parse(svg);
  if (!p.hasBox) warn.push('no viewBox and no width/height');
  let aspect = '—', boxAspect = '—';
  if (p.hasBox && a.box) {
    const fileAspect = p.w / p.h, boxAspectN = a.box.w / a.box.h;
    aspect = fileAspect.toFixed(3); boxAspect = boxAspectN.toFixed(3);
    if (!p.stretch && Math.abs(fileAspect - boxAspectN) / boxAspectN > .03) {
      warn.push(`aspect ${fileAspect.toFixed(2)} vs box ${boxAspectN.toFixed(2)} — suggested h = ${Math.round(a.box.w / fileAspect)} (w ${a.box.w})`);
    }
  } else if (p.hasBox) aspect = (p.w / p.h).toFixed(3);
  if (p.hasBox && hasBackgroundRect(svg, { w: p.w, h: p.h })) warn.push('looks like it has a background; remove it');

  return { where, box: a.box ? `${a.box.w}×${a.box.h}` : '—', viewBox: p.from || '—', aspect, boxAspect, stretch: p.stretch,
    status: warn.length ? 'WARN: ' + warn.join('; ') : (p.stretch && a.box ? 'ok (stretched to the box)' : 'ok') };
}

let errors = 0, warns = 0, finals = 0, placeholders = 0, total = 0, deskFinal = 0;
const pad = (s, n) => String(s).padEnd(n);

for (const entry of MACHINES) {
  const M = await import(`../site/art/machines/${entry.id}/manifest.js`);
  console.log(`\n${M.MACHINE.name} (${M.MACHINE.id}, ${M.MACHINE.mechanism}) — art/machines/${M.MACHINE.id}/ → art/placeholder/`);
  console.log(`  ${pad('layer', 14)} ${pad('file', 18)} ${pad('used', 12)} ${pad('viewBox', 20)} ${pad('aspect', 7)} ${pad('box', 9)} status`);
  for (const a of assets(M)) {
    const r = check(M, a);
    total++;
    if (r.where === 'final') finals++; else if (r.where === 'placeholder') placeholders++;
    if (r.status.startsWith('ERROR')) errors++; else if (r.status.startsWith('WARN')) warns++;
    console.log(`  ${pad(a.layer, 14)} ${pad(a.name, 18)} ${pad(r.where, 12)} ${pad(r.viewBox, 20)} ${pad(r.aspect, 7)} ${pad(r.box, 9)} ${r.status}`);
  }
}
/* ---------- the desks: raster, one WebP per desk (art study §5.5) ---------- */
console.log(`\nDesks — art/desks/ → the #desk photograph`);
console.log(`  ${pad('id', 14)} ${pad('file', 18)} ${pad('used', 12)} status`);
for (const d of DESKS) {
  const file = join(artRoot, 'desks', `${d.id}.webp`);
  if (!existsSync(file)) {
    errors++;
    console.log(`  ${pad(d.id, 14)} ${pad(`${d.id}.webp`, 18)} ${pad('MISSING', 12)} ERROR: no file`);
    continue;
  }
  const kb = Math.round(statSync(file).size / 1024);
  deskFinal++;
  const heavy = kb > 200;
  if (heavy) warns++;
  console.log(`  ${pad(d.id, 14)} ${pad(`${d.id}.webp`, 18)} ${pad('final', 12)} ${heavy ? `WARN: ${kb} KB (over 200 KB)` : `ok (${kb} KB)`}`);
}

console.log(`\n${total} art files across ${MACHINES.length} machines: ${finals} final, ${placeholders} placeholder.`);
console.log(`${deskFinal}/${DESKS.length} desk images final. ${warns} warnings, ${errors} errors.`);
process.exit(errors ? 1 : 0);
