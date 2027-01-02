// Shared, mutable scroll/pointer state. GSAP writes it, the 3D scene reads it every frame.
// A plain object (not React state) so scrolling never re-renders React.
export const sceneState = {
  /** 0 → 1 while "The product" chapter is scrolled: camera orbits the kada. */
  orbit: 0,
  /** 0 = assembled, 1 = fully exploded ("Every detail" chapter). */
  explode: 0,
  /** Which part is highlighted in the exploded view (-1 = none). */
  active: -1,
  /** 1 = kada sits beside the text, 0 = centred. */
  side: 1,
  /** 0 → 1 as the final call to action comes in. */
  final: 0,
  /** 0 → 1: turn the engraving to face the camera (Designs chapter). */
  face: 0,
  /** Extra turn from dragging, in radians. */
  drag: 0,
  /** Pointer position, -1…1, for the hero tilt. */
  pointerX: 0,
  pointerY: 0,
  /** Index into DESIGNS: which engraving the 3D kada shows. */
  design: 1,
};

export type KadaPart = 'band' | 'liner' | 'plaque' | 'hinge';

/**
 * The design switcher. Each design is a real product; the 3D kada shows its engraving
 * and lining, and the price, photo and link come from that product.
 */
export const DESIGNS = [
  { key: 'om', label: 'Om', sku: 'SPA-K010', engraving: 'ॐ', liner: 'gold' },
  { key: 'ram', label: 'Jai Shri Ram', sku: 'SPA-DK6', engraving: 'जय श्री राम', liner: 'silver' },
  { key: 'mahadev', label: 'Mahadev', sku: 'SPA-K1', engraving: 'महादेव', liner: 'gold' },
  { key: 'radhe', label: 'Radhe', sku: 'SPA-8', engraving: 'राधे', liner: 'silver' },
  { key: 'plain', label: 'Plain', sku: 'SPA-K014', engraving: '', liner: 'gold' },
] as const;

/** One feature per part, shown in the exploded view. Only real, checkable facts. */
export const FEATURES: { part: KadaPart; label: string; title: string; text: string }[] = [
  { part: 'band', label: 'Gold band', title: 'Gold-plated finish', text: 'A mirror-polished gold finish over brass, made to be worn every day.' },
  { part: 'plaque', label: 'Engraving', title: 'Designs with meaning', text: 'Om, Jai Shri Ram, Mahadev, Radhe – or clean and plain.' },
  { part: 'liner', label: 'Inner band', title: '1-year coating warranty', text: 'If the finish gives up within a year, the warranty covers it.' },
  { part: 'hinge', label: 'Hinge', title: 'Cash on Delivery', text: 'Pay when it reaches you. 7-day returns on unused pieces.' },
];
