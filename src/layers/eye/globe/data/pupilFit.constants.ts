/** Iris vertices nearer the axis than this are the pupil margin's rounded rim (whole_eye.py's
 * model: rim from 2.01 mm, the flat front from about 2.2 mm), fitted by `fitIrisMargin`. */
export const IRIS_MARGIN_FIT_MM = 2.1;
/** Lens vertices nearer the axis than this, on its front half, fix the front sphere
 * (`fitLensFront`): what the pupil, about 2 mm in radius, can show of it. */
export const LENS_FRONT_FIT_MM = 2.5;
