// Shared constants for the Halcyon No. 4 (plan §5.2).
// Geometry and tunables live here so nothing else has to spell out a number.

export const CW = 10.2;          // px per character column
export const LH = 26;            // px per line
export const COLS = 46;          // characters per line
export const BELL_COL = 39;      // COLS - 7
export const LPP = 26;           // lines per page (sheet)
export const SHEET_H = 840;      // px, fixed sheet height
export const TEXT_TOP = 92;      // px, first baseline box inside sheet
export const TAB = '     ';      // Tab inserts 5 spaces
export const SAVE_DEBOUNCE_MS = 400;
export const KEY_PREFIX = 'halcyon:v1:';
export const DEFAULT_COLOUR = 'black';
export const RED_INK = '#9c1c22';   // period-appropriate ribbon red, matches the vibrator
