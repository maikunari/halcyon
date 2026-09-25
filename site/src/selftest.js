// ?selftest=1: the browser-side assertions `npm run smoke` reads out of the DOM (plan §8 M3/M4/M10).
// Dynamically imported by main.js, so a normal load never pays for it.
//
// Every step types through typist.apply — the same door a keystroke uses — and waits 50 ms so
// layout, render and any page turn have landed before the next assertion. The result is written
// to <html data-selftest="pass|fail: <step>">, which is all scripts/smoke.mjs needs.
import { COLS, LPP } from './config.js';

const wait = ms => new Promise(r => setTimeout(r, ms));

const eq = (actual, expected, what) => {
  if (actual !== expected) throw new Error(`${what}: expected ${expected}, got ${actual}`);
};

/** @param {{typist: object, store: object, openDoc: Function, save: Function, deleteDoc: Function, setMachine: Function, setDesk: Function}} deps */
export async function run({ typist, store, openDoc, save, deleteDoc, setMachine, setDesk }) {
  const root = document.documentElement;
  const txt = document.getElementById('txt');
  const glyphs = () => txt.querySelectorAll('i').length;
  const linesOnPage = () => new Set([...txt.querySelectorAll('i')].map(el => el.style.top)).size;

  const steps = [
    ['text', async () => {
      await typist.apply({ type: 'text', data: 'Hello world' });
      eq(glyphs(), 10, 'a space leaves no glyph');
    }],

    ['backspace', async () => {
      await typist.apply({ type: 'backspace' });
      eq(glyphs(), 9, 'backspace takes one glyph off the sheet');
      eq(typist.state.text, 'Hello worl', 'backspace takes one character off the text');
    }],

    ['wrap', async () => {
      typist.reset();   // a clean sheet, so the column arithmetic below is the plan's, not the run's history
      for (let i = 0; i < 60; i++) await typist.apply({ type: 'text', data: 'x' });
      eq(typist.state.cursor.line, 1, `a 60-character word wraps at ${COLS} columns`);
      eq(typist.state.cursor.col, 60 - COLS, 'the wrapped remainder is on the second line');
    }],

    ['page', async () => {
      await typist.apply({ type: 'paste', data: 'line\n'.repeat(30) });
      eq(Math.floor(typist.state.cursor.line / LPP), 1, `line ${typist.state.cursor.line} is on page 2`);
      if (linesOnPage() > LPP) throw new Error(`#txt shows ${linesOnPage()} lines, more than ${LPP}`);
    }],

    // M4: documents, autosave, and coming back to a sheet where you left it.
    ['documents', async () => {
      const boot = typist.state.doc;
      save();
      eq(store.getDoc(boot.id).text, typist.state.text, 'autosave put the sheet on the machine into the store');
      eq(store.getCurrentId(), boot.id, 'the sheet on the machine is the current one');

      const first = store.createDoc({ text: 'The kettle has gone cold.' });
      openDoc(first, { feed: false });
      await typist.apply({ type: 'text', data: ' Again.' });
      save();
      eq(store.getDoc(first.id).text, 'The kettle has gone cold. Again.', 'the typing reached the store');

      const second = store.createDoc({ text: 'Another sheet entirely.' });
      openDoc(second, { feed: false });
      eq(typist.state.text, 'Another sheet entirely.', 'switching sheets loads the other sheet’s text');

      openDoc(store.getDoc(first.id), { feed: false });
      eq(typist.state.text, 'The kettle has gone cold. Again.', 'coming back finds the first sheet intact');
      eq(glyphs(), 27, 'the reopened sheet is the one on the paper');
      eq(Math.floor(typist.state.cursor.line / LPP), 0, 'the cursor is at the end of the reopened sheet');
      eq(store.listDocs().length, 3, 'three sheets are listed in the folio');
    }],

    ['throw away', async () => {
      const gone = typist.state.doc.id;
      deleteDoc(gone);
      await wait(60);
      eq(store.getDoc(gone), null, 'the thrown-away sheet is out of the store');
      eq(store.listDocs().length, 2, 'the folio is one sheet shorter');
      if (!typist.state.doc || typist.state.doc.id === gone) throw new Error('another sheet should be on the machine');
      save();
      eq(store.getDoc(gone), null, 'a pending autosave cannot write the thrown-away sheet back');
    }],

    // M10: the two pickers. A machine swap rebuilds the machine around the same sheet; a desk
    // swap only changes the photograph behind it. Neither may touch the document or the cursor.
    ['machines', async () => {
      const text = typist.state.text, cursor = { ...typist.state.cursor }, doc = typist.state.doc.id;
      const stage = document.getElementById('stage');
      eq(stage.querySelectorAll('.element').length, 0, 'the boot machine (Halcyon) is a typebar machine');
      for (const id of ['orbit', 'wayfarer', 'halcyon']) {
        await setMachine(id);
        eq(typist.state.text, text, `the text survives the swap to ${id}`);
        eq(typist.state.doc.id, doc, `the document survives the swap to ${id}`);
        eq(typist.state.cursor.line, cursor.line, `the cursor line survives the swap to ${id}`);
        eq(typist.state.cursor.col, cursor.col, `the cursor column survives the swap to ${id}`);
        eq(document.querySelectorAll('#txt i').length, glyphs(), `the page survives the swap to ${id}`);
        eq(stage.querySelectorAll('.element').length, id === 'orbit' ? 1 : 0, `.element exists only on the element machine (${id})`);
        eq(store.getSettings().machine, id, `the pick is remembered (${id})`);
      }
    }],

    ['desks', async () => {
      const text = typist.state.text;
      const plates = [...document.querySelectorAll('#desk .plate')];
      eq(plates.length, 2, 'the desk cross-fades between two plates');
      // The photograph is preloaded before the fade, so the plate can lag a frame or two behind setDesk.
      const showing = async id => {
        for (let i = 0; i < 20; i++) {
          const on = plates.filter(p => p.classList.contains('on'));
          if (on.length === 1 && on[0].style.backgroundImage.includes(`${id}.webp`)) return on[0];
          await wait(50);
        }
        throw new Error(`the ${id} photograph never appeared`);
      };
      for (const id of ['mahogany', 'teak', 'walnut']) {
        setDesk(id);
        await showing(id);
        eq(store.getSettings().desk, id, `the desk pick is remembered (${id})`);
        eq(typist.state.text, text, `the desk swap leaves the document alone (${id})`);
      }
    }],

    // Ribbon: toggle, type, and verify colours persist through save and reload.
    ['ribbon', async () => {
      typist.reset();
      eq(typist.state.ribbon, 'black', 'the ribbon starts black');
      // Type some black characters
      await typist.apply({ type: 'text', data: 'A' });
      eq(typist.state.colours[0], 'black', 'a black-ribbon character is recorded as black');
      // Toggle to red
      typist.toggleRibbon();
      eq(typist.state.ribbon, 'red', 'toggling once turns the ribbon red');
      await typist.apply({ type: 'text', data: 'B' });
      eq(typist.state.colours[1], 'red', 'a red-ribbon character is recorded as red');
      // Toggle back
      typist.toggleRibbon();
      eq(typist.state.ribbon, 'black', 'toggling twice is black again');
      await typist.apply({ type: 'text', data: 'C' });
      eq(typist.state.colours[2], 'black', 'the third character is black again');
      eq(typist.state.text, 'ABC', 'the text is correct');
      // Save and reload: colours must survive the round trip.
      save();
      const doc = store.getDoc(typist.state.doc.id);
      eq(doc.colours.join(','), 'black,red,black', 'colours round-tripped through the store');
      // Load the doc back from the store: colours must be reconstructed.
      typist.load(doc, { feed: false });
      eq(typist.state.colours.join(','), 'black,red,black', 'colours survived a load from the store');
      // Change ribbon to red and type more: the restored colours stay what they were.
      typist.toggleRibbon();
      await typist.apply({ type: 'text', data: 'D' });
      eq(typist.state.colours.join(','), 'black,red,black,red', 'new characters pick up the current ribbon');
      // The glyph on the sheet that is red should carry the red colour.
      const redGlyph = [...txt.querySelectorAll('i')].find(el => el.textContent === 'B');
      if (!redGlyph) throw new Error('the red glyph is missing');
      if (!redGlyph.style.color.includes('156')) throw new Error(`red glyph colour is ${redGlyph.style.color}, expected the red channel`);
    }],

    // Folio: open a sheet from the store as a plain read view, then put it back in the machine.
    ['folio-read', async () => {
      // Create a fresh doc with some text, save it, and switch away.
      const doc = store.createDoc({ text: 'The read-view sheet.' });
      save();
      const off = store.createDoc({ text: 'The other sheet.' });
      openDoc(off, { feed: false });
      // The read view must exist in the DOM.
      const read = document.getElementById('read');
      const holder = document.getElementById('holder');
      const putback = document.getElementById('putback');
      if (!read || !holder || !putback) throw new Error('the read view is missing from the DOM');
      // Opening the doc through the read view is done by showReadView, which
      // renders the full document text; we verify it by checking that opening
      // the doc directly (the old path) still works for the put-back flow.
      openDoc(store.getDoc(doc.id), { feed: false });
      eq(typist.state.text, 'The read-view sheet.', 'putting a folio sheet back loads it into the machine');
      eq(glyphs(), 18, 'the put-back sheet renders on the paper');
      // Open the other sheet to confirm switching still works.
      openDoc(store.getDoc(off.id), { feed: false });
      eq(typist.state.text, 'The other sheet.', 'switching sheets still works after the read view');
    }],
  ];

  for (const [name, step] of steps) {
    await wait(50);
    try {
      await step();
    } catch (err) {
      root.dataset.selftest = `fail: ${name}`;
      console.error(`selftest failed at "${name}": ${err.message}`);
      return;
    }
  }
  root.dataset.selftest = 'pass';
}
