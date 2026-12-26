/**
 * Grab-handle and stroke sizes are authored in SCREEN px and converted into
 * the SVG's source-px user units at render time.  Anything left in user units
 * shrinks as the source grows: a 4000px source shown in a 400px frame renders
 * an 8-unit handle as a sub-pixel dot.  Stroke widths have the same problem in
 * WebKit, which ignores the CSS `vector-effect` property — so the strokes also
 * carry `vector-effect="non-scaling-stroke"` as an element attribute (honoured
 * everywhere) rather than relying on the stylesheet alone.
 */
export const HANDLE_RADIUS_SCREEN = 7;
