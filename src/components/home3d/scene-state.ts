// Shared, mutable scroll/pointer state. GSAP writes it, the 3D scene reads it every frame.
// A plain object (not React state) so scrolling never re-renders React.
export const sceneState = {
  /** 0 → 1 while the Story section is scrolled: camera orbits the kada. */
  orbit: 0,
  /** 0 = assembled, 1 = fully exploded (Features section). */
  explode: 0,
  /** Which part is highlighted in the exploded view (-1 = none). */
  active: -1,
  /** 1 = kada sits beside the text (hero, story), 0 = centred. */
  side: 1,
  /** 0 → 1 as the final CTA comes in: kada rises above the button. */
  final: 0,
  /** Pointer position, -1…1, for the hero tilt. */
  pointerX: 0,
  pointerY: 0,
};

export type KadaPart = 'band' | 'liner' | 'plaque' | 'hinge';

/** One feature per part, shown in the exploded view. Only real, checkable facts. */
export const FEATURES: { part: KadaPart; title: string; text: string }[] = [
  { part: 'band', title: 'Gold-plated finish', text: 'A mirror-polished gold finish over brass, made to be worn every day.' },
  { part: 'plaque', title: 'Designs with meaning', text: 'Om, Jai Shri Ram, Mahadev, Radhe – or clean and plain. Pick the one that is you.' },
  { part: 'liner', title: '1-year coating warranty', text: 'If the finish gives up within a year, the warranty covers it.' },
  { part: 'hinge', title: 'Cash on Delivery', text: 'Pay when it reaches you. 7-day returns on unused pieces.' },
];
