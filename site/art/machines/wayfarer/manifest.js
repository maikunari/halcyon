// "Wayfarer Five": 1940s glossy black four-bank portable (Underwood Champion / Royal QDL lineage).
// The art contract: boxes are stage px (820xSTAGE.h) unless in:'carriage'. To align the final art,
// open /?machine=wayfarer&debug=art (or &grid), then change numbers here. Never change code for art.
export const MACHINE = { id: 'wayfarer', name: 'Wayfarer Five', era: '1940s portable', mechanism: 'typebar' };
export const STAGE = { w: 820, h: 750 };
export const CARRIAGE = { x: 290, y: 0, w: 720, h: 170 };
export const ART = {
  lever:         { src: 'lever.svg',          box: { x: -150, y: 18,  w: 130, h: 113 }, in: 'carriage', pivot: { x: 128, y: 100 } },
  carriageBack:  { src: 'carriage-back.svg',  box: { x: -46,  y: 80,  w: 812, h: 90 },  in: 'carriage' },
  carriageFront: { src: 'carriage-front.svg', box: { x: -10,  y: 60,  w: 740, h: 24 },  in: 'carriage' },
  body:          { src: 'machine-body.svg',   box: { x: 30,   y: 134, w: 760, h: 616 }, in: 'stage' },
  spacebar:      { src: 'spacebar.svg',       box: { x: 230,  y: 700, w: 360, h: 44 },  in: 'stage' },
};
// cups are drawn in perspective, so the spool is squashed by tilt (a wrapper scaleY) and spins inside it
export const SPOOL = { src: 'spool.svg', tilt: .5, at: [{ cx: 170, cy: 198, r: 62 }, { cx: 652, cy: 198, r: 62 }] };
export const KEYCAP = { src: 'keycap.svg', wideSrc: 'keycap.svg', wideAspect: 1, shape: 'round', upper: true,
  label: { color: '#f3efe4', font: 'Special Elite', scale: .42, wideSize: 9 } };
export const KEY_CENTER_X = 410;
export const ROWS = [
  { chars: '1234567890-', y: 470, d: 38, pitch: 51, offset: -16 },
  { chars: 'qwertyuiop',  y: 527, d: 40, pitch: 54, offset: -4 },
  { chars: 'asdfghjkl;',  y: 584, d: 42, pitch: 56, offset: 10 },
  { chars: 'zxcvbnm,./',  y: 641, d: 44, pitch: 57, offset: 20 },
];
// 1940s portables have round shift/lock/backspace keys; the return is the lever, not a key.
export const WIDE_KEYS = [
  { id: 'shift',  label: 'SHIFT', x: 112, y: 641, d: 44, shape: 'round' },
  { id: 'shiftR', label: 'SHIFT', x: 738, y: 641, d: 44, shape: 'round' },
  { id: 'lock',   label: 'LOCK',  x: 118, y: 584, d: 42, shape: 'round' },
  { id: 'back',   label: 'BACK',  x: 700, y: 470, d: 38, shape: 'round' },
];
export const STRIKE = { x: 410, y: 126 };
export const BASKET = { cx: 410, cy: 240, rIn: 60, rOut: 200, ry: 130, a0: 14, a1: 166 };
export const GUIDE = { left: '372px', top: '134px', width: '76px' };
export const VIBRATOR = { left: '395px', top: '141px' };
export const WORDMARK = { x: 410, y: 427, text: 'WAYFARER', font: 'Limelight', weight: 400, size: 25, spacing: 10,
  fill: [[0, '#f7e3a6'], [.5, '#d8b46a'], [1, '#8a6424']] };
export const EMBLEM = { src: 'emblem.svg' };
