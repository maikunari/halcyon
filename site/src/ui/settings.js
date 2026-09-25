// The two pickers in the top-right control area: which machine, and which desk (art study §5.3).
// Pure DOM glue: it reads the two indexes, builds the <select>s and calls back into main.js.
// It holds no state of its own — the choice is the store's, and the machine and the desk are
// independent, so any machine can sit on any desk.
import { MACHINES } from '../../art/machines/index.js';
import { DESKS } from '../../art/desks/index.js';

/**
 * @param {object} opts
 * @param {HTMLElement} opts.host the #picks row inside .ctl
 * @param {string} opts.machine the machine id to show
 * @param {string} opts.desk the desk id to show
 * @param {(id: string) => void} opts.onMachine
 * @param {(id: string) => void} opts.onDesk
 */
export function createPickers({ host, machine, desk, onMachine, onDesk }) {
  const pick = (label, id, options, value) => {
    const wrap = document.createElement('label');
    wrap.className = 'pick';
    wrap.htmlFor = id;
    const name = document.createElement('span');
    name.textContent = label;
    const sel = document.createElement('select');
    sel.id = id;
    for (const o of options) {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      if (o.title) opt.title = o.title;
      sel.appendChild(opt);
    }
    sel.value = value;
    wrap.append(name, sel);
    host.appendChild(wrap);
    return sel;
  };

  // The name is what fits in the pill; the era rides along as the option's own title.
  const machineSel = pick('Machine', 'pick-machine',
    MACHINES.map(m => ({ value: m.id, label: m.name, title: m.era })), machine);
  const deskSel = pick('Desk', 'pick-desk', DESKS.map(d => ({ value: d.id, label: d.name })), desk);

  machineSel.onchange = () => onMachine(machineSel.value);
  deskSel.onchange = () => onDesk(deskSel.value);

  return {
    setMachine: id => { machineSel.value = id; },
    setDesk: id => { deskSel.value = id; },
  };
}
