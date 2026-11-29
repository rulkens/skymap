/** Label text height in CSS px; the app's label clamp runs 16 to 36. */
export const LABEL_TEXT_CSS_PX = 22;
/** Distance between two labels' centres in a column, in text heights. */
export const LABEL_LINE_GAP = 1.6;
/** The frame's edge and the eye's silhouette keep this clear of the columns, CSS px. */
export const LABEL_PAD_CSS_PX = 28;
/** Between a text's near edge and its leader's end, CSS px. */
export const LEADER_TEXT_GAP_CSS_PX = 8;
export const LEADER_WIDTH_CSS_PX = 1.3;
export const LEADER_DOT_RADIUS_CSS_PX = 3.6;
/** Straight RGBA of the text and its leader. */
export const LABEL_COLOR: [number, number, number, number] = [1, 0.96, 0.84, 1];

/** A label moves to its slot with this time constant, and fades with that one. */
export const LABEL_EASE_MS = 90;
export const LABEL_FADE_MS = 160;
/** A label keeps its side and anchor until another choice is cheaper by this much of the silhouette radius, in px of leader (`layoutLabels`). */
export const LABEL_HYSTERESIS = 0.2;

/** An anchor is fully shown once the viewer's cosine to its normal reaches the second, gone at the first. */
export const FACING_FADE: readonly [number, number] = [0.2, 0.45];

/** The globe's radius for the silhouette the columns stay outside of, mm (a little over the 12.25 mm sphere). */
export const SILHOUETTE_RADIUS_MM = 12.6;
/** Where to look for a vessel in the sclera map: polar angle from the optical axis, and azimuth, degrees. */
export const VESSEL_POLAR_RANGE_DEG: readonly [number, number] = [40, 66];
export const VESSEL_AZIMUTH_RANGE_DEG: readonly [number, number] = [-5, 60];
/** The vessel scan's resolution: the map is reduced to this many texels a side. */
export const VESSEL_SCAN_SIZE = 1024;

/** The optic disc on the retina ellipsoid, polar angle from the back pole and azimuth from +x: the
 * retina bake's own numbers (`retina_disc.json` disc.psiDeg / phiDeg, from buildRetinaMap.py), nasal = +x. */
export const OPTIC_DISC_PSI_DEG = 24.24;
export const OPTIC_DISC_PHI_DEG = 5.73;

/** The cornea as one sphere air to aqueous, for where a point behind it appears: the apex at the origin,
 * the radius and indices the eye shader's `leaveCornea` uses (optics.wesl, CORNEA_EQUIVALENT_RADIUS_MM, AQUEOUS_INDEX). */
export const CORNEA_EQUIVALENT_RADIUS_MM = 7.35;
export const AQUEOUS_INDEX = 1.336;
/** Rounds of the apparent-point solve; it converges in a few. */
export const APPARENT_POINT_ITERATIONS = 12;
