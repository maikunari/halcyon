// ?debug=art and ?grid overlays (plan §6.7, plus the 20px grid the art study found faster for
// tuning). Dynamically imported by main.js only in those modes, so normal loads never pay for it.
import { CW } from './config.js';

export function initDebug({ stage, manifest: M, debug, grid }) {
  const mech = M.MACHINE.mechanism;
  if (debug) {
    document.body.classList.add('debug');
    const dot = (x, y) => {
      const d = document.createElement('b');
      d.className = 'dot';
      Object.assign(d.style, { left: x + 'px', top: y + 'px' });
      stage.appendChild(d);
    };
    // strike point at column 0: on an element machine that is also the element's hot point
    dot(mech === 'element' ? M.STRIKE.x0 : M.STRIKE.x, M.STRIKE.y);
    for (const s of M.SPOOL?.at || []) dot(s.cx, s.cy);                // spool centres
    if (M.BASKET) dot(M.BASKET.cx, M.BASKET.cy);                       // basket centre
  }

  if (grid) {
    const H = M.STAGE.h, g = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    g.id = 'grid';
    g.setAttribute('viewBox', `0 0 ${M.STAGE.w} ${H}`);
    const line = (x1, y1, x2, y2, major, label, tx, ty) => {
      const l = document.createElementNS(g.namespaceURI, 'line');
      l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
      l.setAttribute('stroke', major ? '#0ff' : '#0ff5'); l.setAttribute('stroke-width', major ? 1 : .5);
      g.appendChild(l);
      if (label) {
        const t = document.createElementNS(g.namespaceURI, 'text');
        t.setAttribute('x', tx); t.setAttribute('y', ty); t.setAttribute('fill', '#0ff');
        t.setAttribute('font-size', 11); t.textContent = label;
        g.appendChild(t);
      }
    };
    for (let x = 0; x <= M.STAGE.w; x += 20) line(x, 0, x, H, !(x % 100), x % 100 ? '' : String(x), x + 2, 12);
    for (let y = 0; y <= H; y += 20) line(0, y, M.STAGE.w, y, !(y % 100), y % 100 ? '' : String(y), 2, y - 2);
    stage.appendChild(g);
  }

  // pointer position in stage coordinates, so numbers can be read off the art
  const read = document.createElement('div');
  read.id = 'readout';
  read.textContent = `${M.MACHINE.id} · stage ${M.STAGE.w}×${M.STAGE.h} · CW ${CW}`;
  document.body.appendChild(read);
  addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    const s = r.width / M.STAGE.w;
    read.textContent = `x ${((e.clientX - r.left) / s).toFixed(1)}  y ${((e.clientY - r.top) / s).toFixed(1)}`
      + `  ·  scale ${s.toFixed(3)}  ·  ${M.MACHINE.id} (${mech})`;
  });
}
