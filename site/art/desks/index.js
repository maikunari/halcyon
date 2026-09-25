// The desks: the photograph behind the machine (art study §2.4, §5.5).
// Pure data (no window/document), so tests and the settings picker can both import it.
// Each file is a 2560 px WebP of about 90-100 KB, sitting in site/art/desks/<id>.webp.
// No desk is bound to a machine: the writer picks both, independently (§5.3).
export const DESKS = [
  { id: 'walnut',   name: 'Walnut writing desk' },
  { id: 'mahogany', name: 'Mahogany with a leather inset' },
  { id: 'teak',     name: 'Mid-century teak' },
];
// Walnut is the default: it is closest to the prototype's CSS desk, and its edge props
// (pencil, envelope, coffee ring) match the ones the prototype drew.
export const DEFAULT_DESK = 'walnut';
