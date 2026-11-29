// eye/retinaLayersSectionFragment.wesl — under a cut, the OCT patch's faces a section pulls in front
// of the cut face (retinaLayersSurface.wesl), at the depth it pulls them to; the rest keep their own
// (retinaLayersFragment.wesl, which says why only these write one).

import package::eye::retinaLayers::RetinaLayersVertexOut;
import package::eye::retinaLayersSurface::retinaLayersSurface;

const SECTIONS = true;

struct RetinaLayersOut {
  @location(0) colour: vec4<f32>,
  @builtin(frag_depth) depth: f32,
};

@fragment
fn fs(in: RetinaLayersVertexOut) -> RetinaLayersOut {
  let shade = retinaLayersSurface(in, SECTIONS);
  return RetinaLayersOut(shade.colour, shade.depth);
}
