// eye/retinaLayersFragment.wesl — the OCT patch where it keeps its own depth (retinaLayersSurface.wesl),
// left to the rasterizer. A written depth is one per pixel, at its centre, while 4x MSAA shades a
// fragment where any sample is covered: the rim's wall, edge-on from the vitreous, read there a depth
// extrapolated over 0.1 mm nearer than the wall and beat the retina mesh 1 um above it, a dotted ring
// round the patch. Only the sections a cut pulls forward write depth (retinaLayersSectionFragment.wesl).

import package::eye::retinaLayers::RetinaLayersVertexOut;
import package::eye::retinaLayersSurface::retinaLayersSurface;

const OWN_DEPTH = false;

@fragment
fn fs(in: RetinaLayersVertexOut) -> @location(0) vec4<f32> {
  return retinaLayersSurface(in, OWN_DEPTH).colour;
}
