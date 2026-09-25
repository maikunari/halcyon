// "Halcyon Nº 4": late-1930s Art Deco seafoam portable, redone realistically (its own quiver set).
// This is DEFAULT_MACHINE: the machine the app boots on.
export const MACHINE = { id: 'halcyon', name: 'Halcyon Nº 4', era: '1930s Art Deco portable', mechanism: 'typebar' };
export const STAGE = { w: 820, h: 750 };
export const CARRIAGE = { x: 290, y: 0, w: 720, h: 170 };
export const ART = {
  lever:         { src: 'lever.svg',          box: { x: -150, y: 24,  w: 130, h: 103 }, in: 'carriage', pivot: { x: 124, y: 96 } },
  carriageBack:  { src: 'carriage-back.svg',  box: { x: -46,  y: 80,  w: 812, h: 90 },  in: 'carriage' },
  carriageFront: { src: 'carriage-front.svg', box: { x: -10,  y: 60,  w: 740, h: 24 },  in: 'carriage' },
  body:          { src: 'machine-body.svg',   box: { x: 20,   y: 132, w: 780, h: 618 }, in: 'stage' },
  spacebar:      { src: 'spacebar.svg',       box: { x: 228,  y: 708, w: 364, h: 30 },  in: 'stage' },
};
// cups are drawn in perspective, so the spool is squashed by tilt (a wrapper scaleY) and spins inside it
export const SPOOL = { src: 'spool.svg', tilt: .55, at: [{ cx: 170, cy: 196, r: 66 }, { cx: 650, cy: 196, r: 66 }] };
export const KEYCAP = { src: 'keycap.svg', wideSrc: 'keycap-wide.svg', wideAspect: 1.9, shape: 'round', upper: true,
  label: { color: '#3b2b1c', font: 'Poiret One', scale: .46, wideSize: 11 } };
export const KEY_CENTER_X = 410;
export const ROWS = [
  { chars: '1234567890-', y: 480, d: 36, pitch: 51, offset: -16 },
  { chars: 'qwertyuiop',  y: 536, d: 38, pitch: 53, offset: -6 },
  { chars: 'asdfghjkl;',  y: 592, d: 40, pitch: 55, offset: 8 },
  { chars: 'zxcvbnm,./',  y: 648, d: 42, pitch: 53, offset: 12 },
];
// Halcyon keeps the prototype's capsule SHIFT / LOCK / BACK / RETURN keys.
export const WIDE_KEYS = [
  { id: 'shift',  label: 'SHIFT',  x: 116, y: 648, d: 42, w: 66 },
  { id: 'shiftR', label: 'SHIFT',  x: 722, y: 648, d: 42, w: 66 },
  { id: 'lock',   label: 'LOCK',   x: 108, y: 592, d: 40, w: 64 },
  { id: 'back',   label: 'BACK',   x: 700, y: 480, d: 36, w: 62 },
  { id: 'return', label: 'RETURN', x: 706, y: 536, d: 38, w: 66 },
];
export const STRIKE = { x: 410, y: 126 };
export const BASKET = { cx: 410, cy: 190, rIn: 60, rOut: 200, ry: 150, a0: 14, a1: 166 };
export const GUIDE = { left: '372px', top: '134px', width: '76px' };
export const VIBRATOR = { left: '395px', top: '141px' };
export const WORDMARK = { x: 410, y: 392, text: 'HALCYON', font: 'Poiret One', weight: 700, size: 28, spacing: 9,
  fill: [[0, '#f7e3a6'], [.5, '#d8b46a'], [1, '#8a6424']] };
export const EMBLEM = { src: 'emblem.svg' };
