// The Folio: the left drawer that lists every sheet, and the dialog that throws one away
// (plan §8 M4). It holds no document state of its own — it reads store.js and calls back for the
// four things only main.js can do: open a sheet, roll a new one in, rename one, throw one away.
//
// No alert/confirm/prompt anywhere (guardrail 6): the delete question is a native <dialog>.
import { UNTITLED } from '../store.js';

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
const SPANS = [['year', 31536e6], ['month', 2592e6], ['week', 6048e5], ['day', 864e5], ['hour', 36e5], ['minute', 6e4]];

/** "3 minutes ago", "yesterday", "now" — Intl does the wording, we pick the unit. */
export function relativeDate(ms, now = Date.now()) {
  const diff = ms - now;
  for (const [unit, span] of SPANS) if (Math.abs(diff) >= span) return rtf.format(Math.round(diff / span), unit);
  return rtf.format(Math.round(diff / 1000), 'second');
}

/**
 * Rename in place: swap whatever is in `host` for an input, commit on Enter or blur, cancel on
 * Escape. `commit(value)` on a real answer, `commit(null)` when the writer backs out.
 */
export function inlineRename(host, value, commit) {
  if (!host || host.dataset.editing) return;
  host.dataset.editing = '1';
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'rename';
  input.value = value || '';
  input.setAttribute('aria-label', 'Sheet title');
  input.addEventListener('pointerdown', e => e.stopPropagation());   // a click inside is not a click on the row
  input.addEventListener('click', e => e.stopPropagation());
  host.replaceChildren(input);
  input.focus();
  input.select();

  let done = false;
  const finish = keep => {
    if (done) return;
    done = true;
    delete host.dataset.editing;
    commit(keep ? input.value : null);
  };
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
}

/**
 * @param {object} opts
 * @param {object} opts.store the store.js instance
 * @param {object} opts.els { drawer, list, empty, scrim, confirm, title }
 * @param {(id: string) => void} opts.onOpen open a sheet
 * @param {() => void} opts.onNew roll a new sheet in
 * @param {(id: string, title: string) => void} opts.onRename
 * @param {(id: string) => void} opts.onDelete
 * @param {() => void} [opts.onClose] the drawer shut or a rename finished: hand the keyboard back
 */
export function createFolio({ store, els, onOpen, onNew, onRename, onDelete, onClose }) {
  const { drawer, list, empty, scrim, confirm, title } = els;
  const newBtn = drawer.querySelector('#folio-new');
  const closeBtn = drawer.querySelector('#folio-close');
  let asking = null;                        // the id the dialog is asking about

  const isOpen = () => drawer.classList.contains('on');

  function open() {
    render();
    drawer.classList.add('on');
    scrim.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    drawer.focus({ preventScroll: true });   // the keyboard stops typing into the sheet behind
  }

  function close() {
    if (!isOpen()) return;
    drawer.classList.remove('on');
    scrim.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    onClose?.();
  }

  function toggle() { isOpen() ? close() : open(); }

  /** Repaint the list from the store. Never while a rename is being typed. */
  function render() {
    if (drawer.querySelector('[data-editing]')) return;
    const docs = store.listDocs();
    const currentId = store.getCurrentId();
    const now = Date.now();
    list.replaceChildren(...docs.map(doc => row(doc, doc.id === currentId, now)));
    empty.hidden = docs.length > 0;
  }

  function row(doc, current, now) {
    const name = doc.title || UNTITLED;
    const li = document.createElement('li');
    li.className = 'folio-row' + (current ? ' current' : '');
    li.dataset.id = doc.id;

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'folio-open';
    if (current) openBtn.setAttribute('aria-current', 'true');
    const t = document.createElement('span');
    t.className = 'folio-title';
    t.textContent = name;
    const meta = document.createElement('span');
    meta.className = 'folio-meta';
    meta.textContent = `${doc.words} ${doc.words === 1 ? 'word' : 'words'} · ${relativeDate(doc.updated, now)}`;
    openBtn.append(t, meta);
    openBtn.onclick = () => { if (!t.querySelector('input')) onOpen(doc.id); };

    const acts = document.createElement('div');
    acts.className = 'folio-acts';
    const rename = document.createElement('button');
    rename.type = 'button';
    rename.className = 'folio-act';
    rename.textContent = 'Rename';
    rename.setAttribute('aria-label', `Rename “${name}”`);
    rename.onclick = () => inlineRename(t, name, value => {
      if (value === null) render();
      else onRename(doc.id, value);
      drawer.focus({ preventScroll: true });     // the drawer is still open: keep the keyboard out of the sheet
    });
    const throwAway = document.createElement('button');
    throwAway.type = 'button';
    throwAway.className = 'folio-act danger';
    throwAway.textContent = 'Throw away';
    throwAway.setAttribute('aria-label', `Throw away “${name}”`);
    throwAway.onclick = () => ask(doc.id);
    acts.append(rename, throwAway);

    li.append(openBtn, acts);
    return li;
  }

  /** "Throw this sheet away? This can't be undone." — the buttons answer the dialog. */
  function ask(id) {
    asking = id;
    confirm.showModal();
  }

  /** The header title is the current sheet's name; clicking it renames in place. */
  function syncTitle(doc) {
    if (title.dataset.editing) return;
    const name = (doc && doc.title) || UNTITLED;
    if (title.textContent !== name) title.textContent = name;
  }

  newBtn.onclick = () => { onNew(); };
  closeBtn.onclick = () => close();
  scrim.onclick = () => close();
  title.onclick = () => {
    const id = store.getCurrentId();
    const doc = store.getDoc(id);
    if (!doc) return;
    inlineRename(title, doc.title || UNTITLED, value => {
      if (value === null) syncTitle(doc);
      else onRename(id, value);
      onClose?.();                                // back to typing, without a click on the paper
    });
  };
  confirm.addEventListener('close', () => {
    const id = asking;
    asking = null;
    if (id && confirm.returnValue === 'throw') onDelete(id);
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen()) close();
  });

  return { open, close, toggle, isOpen, render, syncTitle };
}
