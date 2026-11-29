// eye/retinaLayersFragment.wesl — the OCT patch where it keeps its own depth (retinaLayersSurface.wesl),
// left to the rasterizer. A written depth is one per pixel, taken at its centre, while 4x MSAA
// shades a fragment where any sample is covered: the rim's wall, edge-on from the vitreous (its first
// face 117 um deep over 0.45 px at 10 mm), read at that centre a depth extrapolated off the
// triangle, over 0.1 mm nearer than the wall, and beat the retina mesh lying 1 um above it at the
// samples it covered: a dotted ring round the patch. Only the sections a cut pulls forward write
// their depth (retinaLayersSectionFragment.wesl).

import package::eye::retinaLayers::RetinaLayersVertexOut;
import package::eye::retinaLayersSurface::retinaLayersSurface;

const OWN_DEPTH = false;
// Where the see-through window opens the tissue (tissueWindow.wesl), or the rest.
override WINDOW_PASS: bool = false;

@fragment
fn fs(in: RetinaLayersVertexOut) -> @location(0) vec4<f32> {
  return retinaLayersSurface(in, OWN_DEPTH, WINDOW_PASS).colour;
}
