// The first-run letter (plan §8 M3). A performance, not a document: every keystroke it makes
// goes through typist.apply, exactly like the writer's own fingers, so word wrap and the page
// turn are exercised by the demo rather than bypassed by it.

// Prototype lines 236–255, with two M3 edits: the x-out word keeps its trailing space
// ("[poetic ]clever.") and the red-ribbon toggle is gone ("T.").
export const LETTER = `                        Harbour Street,
                        a Wednesday, late.

My dear Marguerite,

The kettle has gone cold twice tonight
because I keep forge{r>t}ting it for you. I have
decided this is your fault, and I forgive
you compl{r>e}tely.

I wanted to write something [poetic ]clever.
Instead: the light on the water looked like
your laugh today, and I stood there like a
fool until the ferry left without {mw>me}.

Come home soon. The cat has started sleeping
on your side of the bed, out of protest.

Yours, in every draft,
                T.`;

const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * Turn the letter into a queue of ops.
 *   `{a>b}`  type a, pause, backspace a.length times, type b — the typo and its fix
 *   `[word ]` type the word, pause, backspace it out, x it out
 *   leading spaces are typed as spaces, then a beat
 *   `\n` is a return; everything else is one keystroke
 */
export function compile(src) {
  const q = []; let prev = '';
  src.split('\n').forEach((ln, li) => {
    if (li) q.push({ t: 'pause', ms: rnd(300, 700) }, { t: 'newline' }, { t: 'pause', ms: rnd(350, 800) });
    const lead = ln.match(/^ */)[0].length;
    if (lead) { q.push({ t: 'lead', n: lead }, { t: 'pause', ms: 500 }); ln = ln.slice(lead); }
    for (let i = 0; i < ln.length; i++) {
      const c = ln[i];
      if (c === '{') {
        const j = ln.indexOf('}', i), [w, r] = ln.slice(i + 1, j).split('>');
        [...w].forEach(x => q.push({ t: 'ch', c: x, ms: rnd(60, 110) }));
        q.push({ t: 'pause', ms: rnd(450, 800) });
        for (let k = w.length; k > 1; k--) q.push({ t: 'bs' }, { t: 'pause', ms: 150 });
        q.push({ t: 'bs' }, { t: 'pause', ms: rnd(250, 400) });
        [...r].forEach(x => q.push({ t: 'ch', c: x, ms: rnd(160, 240) }));
        i = j; continue;
      }
      if (c === '[') {
        const j = ln.indexOf(']', i), w = ln.slice(i + 1, j);
        [...w].forEach(x => q.push({ t: 'ch', c: x, ms: rnd(80, 150) }));
        q.push({ t: 'pause', ms: 1300 });
        for (const _ of w) q.push({ t: 'bs' }, { t: 'pause', ms: 90 });
        for (const _ of w) q.push({ t: 'ch', c: 'x', ms: rnd(55, 80) });
        q.push({ t: 'pause', ms: 700 });
        i = j; continue;
      }
      let ms = rnd(70, 150);
      if ('thheinerreanon'.includes(prev + c) && prev) ms -= 35;
      if (c === ' ') { ms = rnd(60, 120); if (Math.random() < .05) ms += rnd(600, 1400); }
      if (c !== c.toLowerCase()) ms += 90;
      if ('.!?'.includes(prev)) ms += rnd(350, 700); else if (',:;'.includes(prev)) ms += rnd(180, 320);
      q.push({ t: 'ch', c, ms: Math.max(35, ms) }); prev = c;
    }
  });
  return q;
}

const HINT_DEMO = 'It is typing by itself. Click anywhere to hear it.';
const HINT_YOURS = 'Your turn. Type anything — Enter returns the carriage, Backspace takes a letter back.';
const HINT_TAKEOVER = 'All yours. Enter returns the carriage; Backspace takes a letter back.';

/**
 * @param {object} opts
 * @param {object} opts.typist the typist to drive
 * @param {HTMLElement} opts.hint the line under the title
 * @param {boolean} [opts.fast] `#fast` in the URL: type at 50× speed, as the prototype does
 */
export function createDemo({ typist, hint, fast = false }) {
  const speed = fast ? .02 : 1;
  let running = false, queue = [];

  const say = text => { if (hint) hint.textContent = text; };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function run() {
    while (running && queue.length) {
      const e = queue.shift();
      if (e.t === 'pause') { await wait(e.ms * speed); continue; }
      if (e.t === 'newline') { await typist.apply({ type: 'newline' }); await wait(520 * speed); continue; }
      if (e.t === 'lead') {
        for (let i = 0; i < e.n && running; i++) { await typist.apply({ type: 'text', data: ' ' }); await wait(rnd(30, 60) * speed); }
        continue;
      }
      if (e.t === 'bs') { await typist.apply({ type: 'backspace' }); await wait(110 * speed); continue; }
      if (e.t === 'ch') { await typist.apply({ type: 'text', data: e.c }); await wait(e.ms * speed); continue; }
    }
    if (running) { running = false; say(HINT_YOURS); }
  }

  return {
    start() {
      if (running) return;
      queue = compile(LETTER);
      running = true;
      say(HINT_DEMO);
      run();
    },
    /** Stand down: a human is typing. A no-op if the demo is not running. */
    stop() {
      if (!running) return;
      running = false;
      queue = [];
      say(HINT_TAKEOVER);
    },
    isRunning: () => running,
  };
}
