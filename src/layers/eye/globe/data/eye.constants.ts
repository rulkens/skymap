/** The stand-in eyeball: an adult globe's ~24 mm diameter, a 4 mm pupil, a 12 mm iris. */
export const EYE_RADIUS_M = 0.012;
export const EYE_PUPIL_RADIUS_M = 0.002;
export const EYE_IRIS_RADIUS_M = 0.006;
/** The globe's bottom above the TILE ground its seat is baked from. The park scan's lawn lies
 * 0.45 m above the tiles here, so this floats the eye 0.3 m over the grass that is drawn. */
export const EYE_LIFT_M = 0.75;
/** The photoreal model's centre behind its cornea apex (mm): half its 24.49 mm outer length. The
 * body's origin is the globe's centre, the model's origin the apex. */
export const EYE_MODEL_CENTRE_DEPTH_MM = 12.25;
