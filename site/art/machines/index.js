// The machine index: which machines exist and which one boots.
// Pure data (no window/document) so tests, art-check and debug can import it.
// Each id has a manifest at site/art/machines/<id>/manifest.js and, once the final art
// is dropped in, art files at site/art/machines/<id>/<name>.svg (falling back per file to
// site/art/placeholder/<name>.svg).
export const MACHINES = [
  { id: 'wayfarer', name: 'Wayfarer Five',     era: '1940s portable' },
  { id: 'orbit',    name: 'Orbit 72 Electric', era: '1960s office electric' },
  { id: 'halcyon',  name: 'Halcyon Nº 4',      era: '1930s Art Deco portable' },
];
export const DEFAULT_MACHINE = 'halcyon';
