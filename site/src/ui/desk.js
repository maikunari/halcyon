// The desk behind the machine: one photograph at a time, cross-faded in place (art study §5.5).
//
// Two stacked .plate layers live inside #desk: the incoming photograph fades in on top while the
// outgoing one fades out underneath, so the swap never flashes. Changing the desk touches nothing
// else — not the stage, not the machine, not the document.
//
// The CSS walnut texture under #desk stays as the fallback: if a WebP never arrives, the plate
// stays transparent and the prototype's own desk shows through.
import { DESKS, DEFAULT_DESK } from '../../art/desks/index.js';

const isDesk = id => DESKS.some(d => d.id === id);
export const deskSrc = id => `art/desks/${id}.webp`;

/**
 * @param {HTMLElement} host #desk
 * @param {{initial?: string, ms?: number}} [opts]
 */
export function createDesk(host, { initial = DEFAULT_DESK, ms = 300 } = {}) {
  const plates = [0, 1].map(() => {
    const el = document.createElement('div');
    el.className = 'plate';
    host.appendChild(el);
    return el;
  });
  let top = 0;                                  // which plate is showing
  let id = '';

  function show(src) {
    const next = plates[top ^ 1], prev = plates[top];
    next.style.transitionDuration = ms + 'ms';
    prev.style.transitionDuration = ms + 'ms';
    next.style.backgroundImage = `url("${src}")`;
    next.classList.add('on');
    prev.classList.remove('on');
    top ^= 1;
  }

  /** Choose a desk. Unknown ids are ignored; the same id twice does nothing. */
  function set(want) {
    if (!isDesk(want) || want === id) return id;
    id = want;
    const src = deskSrc(id);
    // Preload, so the fade lands on a decoded photograph rather than an empty plate. onerror
    // paints anyway: a missing file leaves the plate transparent and the CSS texture shows.
    const img = new Image();
    const paint = () => { if (id === want) show(src); };
    img.onload = paint;
    img.onerror = paint;
    img.src = src;
    return id;
  }

  set(initial);
  return { set, get id() { return id; } };
}
