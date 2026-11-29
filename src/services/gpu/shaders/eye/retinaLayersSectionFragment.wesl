// eye/retinaLayersSectionFragment.wesl — under a cut, the OCT patch's faces a section pulls in front
// of the cut face (retinaLayersSurface.wesl), at the depth it pulls them to; the rest keep their own
// (retinaLayersFragment.wesl, which says why only these write one).

import package::eye::retinaLayers::RetinaLayersVertexOut;
import package::eye::retinaLayersSurface::retinaLayersSurface;
import package::eye::tissueWindow::tissueWindowSampleMask;

const SECTIONS = true;
// Where the see-through window opens the tissue (tissueWindow.wesl), or the rest; its pipeline
// tests against the pulled depth without writing it.
override WINDOW_PASS: bool = false;
// CANDIDATE: the screen door's sample count (`fsScreenDoor`, tissueWindow.wesl).
override SAMPLE_COUNT: u32 = 4u;
// A pulled section's door layer, past the faces' bands (retinaLayersFragment.wesl).
const SECTION_LAYER: u32 = 7u;

struct RetinaLayersOut {
  @location(0) colour: vec4<f32>,
  @builtin(frag_depth) depth: f32,
};

@fragment
fn fs(in: RetinaLayersVertexOut) -> RetinaLayersOut {
  let shade = retinaLayersSurface(in, SECTIONS, WINDOW_PASS, false);
  return RetinaLayersOut(shade.colour, shade.depth);
}

struct ScreenDoorOut {
  @location(0) colour: vec4<f32>,
  @builtin(frag_depth) depth: f32,
  @builtin(sample_mask) mask: u32,
};

@fragment
fn fsScreenDoor(in: RetinaLayersVertexOut) -> ScreenDoorOut {
  let shade = retinaLayersSurface(in, SECTIONS, false, true);
  let mask = tissueWindowSampleMask(shade.cover, in.clip.xy, SECTION_LAYER, SAMPLE_COUNT);
  if (mask == 0u) {
    discard;
  }
  return ScreenDoorOut(shade.colour, shade.depth, mask);
}
