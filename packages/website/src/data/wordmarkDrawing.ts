// The drawing's units: the face at 100, the baseline at 0, set in Cormorant Garamond 600. The second o's origin
// is 191.3 (measured in the browser, ink 194.6 to 236.5), so its counter centre is the point below.
export const WORD = 'cosmomap';
// Set explicitly, as the page's tracking is not the drawing's: the planet sits on the o at this spacing.
export const LETTER_SPACING_EM = -0.024;
export const VIEW_BOX = [-2, -82, 405, 113] as const;
export const PLANET = { cx: 215.5, cy: -19.3, r: 21.5 } as const;
// The tips must clear the neighbouring m stems at hero size, which bounds how wide and how steep the ring can be.
export const RING = { rx: 25, ry: 8, tilt: -18, stroke: 3, halo: 6 } as const;
// The ring's colour: its core, and its two ends fading out.
export const FADE = ['rgb(232 238 255 / 0.95)', 'rgb(200 220 255 / 0.45)'] as const;
// Where along the ring (tip to tip) the colour is the core's and where the end's.
export const FADE_STOPS = [
  [0, 1],
  [0.3, 0],
  [0.7, 0],
  [1, 1],
] as const;
export const RING_TRANSFORM = `rotate(${RING.tilt} ${PLANET.cx} ${PLANET.cy})`;
