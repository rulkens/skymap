/** The OCT patch's disc round the pit, its radius mirrored in shaders/eye/retinaPatch.wesl (parity
 *  test). The scan's 3 mm square, cropped 2 px per edge, reaches 1.43 mm from this pit at its
 *  nearest (nasal) edge; the radius keeps 8 px of it as margin [M]. Over the outer blend ring the
 *  patch's ILM eases onto the smooth wall [M]. */
export const EYE_RETINA_PATCH_RADIUS_MM = 1.35;
export const EYE_RETINA_PATCH_BLEND_MM = 0.2;
/** The rim tucks this far under the retina: the patch's ILM eases to this depth under the wall,
 *  so the retina mesh, whose 0.12 mm facets sag up to 0.15 um under the wall, covers the rim's
 *  edge and its wall [M]. */
export const EYE_RETINA_PATCH_RIM_TUCK_MM = 0.001;
/** The retina's hole stops this far inside the rim: cut by polar angle while the rim is laid by
 *  arc along the wall, at the tuck alone it opened past the rim in places, and a tilted view saw
 *  the rim's wall through a dotted hairline. Inside the rim the retina lies over the tucked ILM. */
export const EYE_RETINA_PATCH_HOLE_INSET_MM = 0.02;
