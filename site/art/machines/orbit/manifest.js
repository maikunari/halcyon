// "Orbit 72": early-1960s signal-red office electric with a golf-ball type element (Selectric lineage).
// Mechanism 'element': the paper and platen never move sideways; the element travels along the trough.
export const MACHINE = { id: 'orbit', name: 'Orbit 72 Electric', era: '1960s office electric', mechanism: 'element' };
export const STAGE = { w: 820, h: 700 };
export const CARRIAGE = { x: 50, y: 0, w: 720, h: 170 };      // fixed: sheet centred on the machine
export const ART = {
  carriageBack:  { src: 'carriage-back.svg',  box: { x: -46,  y: 84,  w: 812, h: 72 },  in: 'carriage' },
  carriageFront: { src: 'carriage-front.svg', box: { x: -10,  y: 60,  w: 740, h: 20 },  in: 'carriage' },
  body:          { src: 'machine-body.svg',   box: { x: 0,    y: 140, w: 820, h: 549 }, in: 'stage' },
  spacebar:      { src: 'spacebar.svg',       box: { x: 230,  y: 552, w: 360, h: 26 },  in: 'stage' },
};
export const SPOOL = null;                                    // ribbon lives in a cartridge on the carrier
export const ELEMENT = { src: 'element.svg', box: { w: 76, h: 70 }, hot: { x: 38, y: 4 } };  // hot = print point in the file
// col 0 prints at x0; the element moves +CW per column (the carriage does not)
export const STRIKE = { x0: 170 + 5.1, y: 138 };
export const KEYCAP = { src: 'keycap.svg', wideSrc: 'keycap-wide.svg', wideAspect: 1.9, shape: 'square', aspect: 1.128, stem: false, upper: true,
  label: { color: '#2b2b2b', font: 'Josefin Sans', weight: 700, scale: .40, wideSize: 8, dy: -3 } };
export const KEY_CENTER_X = 410;
export const ROWS = [                                        // close-set sculpted keys, no stems
  { chars: '1234567890-', y: 422, d: 34, pitch: 44, offset: -11 },
  { chars: 'qwertyuiop',  y: 458, d: 34, pitch: 44, offset: 0 },
  { chars: 'asdfghjkl;',  y: 494, d: 34, pitch: 44, offset: 11 },
  { chars: 'zxcvbnm,./',  y: 530, d: 34, pitch: 44, offset: 22 },
];
export const WIDE_KEYS = [                                   // RETURN is a key here; no lever
  { id: 'tab',    label: 'TAB',    x: 159, y: 458, d: 34, w: 60 },
  { id: 'lock',   label: 'LOCK',   x: 170, y: 494, d: 34, w: 60 },
  { id: 'shift',  label: 'SHIFT',  x: 176, y: 530, d: 34, w: 70 },
  { id: 'shiftR', label: 'SHIFT',  x: 688, y: 530, d: 34, w: 70 },
  { id: 'back',   label: 'BACK',   x: 672, y: 422, d: 34, w: 60 },
  { id: 'return', label: 'RETURN', x: 671, y: 458, d: 34, w: 80 },
];
export const BASKET = null;                                   // no typebars
export const WORDMARK = { x: 410, y: 277, text: 'ORBIT', font: 'Michroma', weight: 400, size: 13, spacing: 7,
  fill: [[0, '#ffffff'], [.5, '#dcdcd8'], [1, '#9a9a96']] };
export const EMBLEM = { src: 'emblem.svg' };
