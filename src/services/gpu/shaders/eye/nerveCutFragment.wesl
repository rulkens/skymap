// eye/nerveCutFragment.wesl — the optic nerve's cut end: pale yellow-white nerve fascicles packed
// in a web of greyer pial septa, as cells of a Voronoi pattern on the plane across the nerve. It
// lies at the nerve's far end, so it dissolves whenever the end fades (clip.wesl `endFaded`).

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::endFaded;
import package::eye::clip::nerveEndMm;
import package::eye::io::eye;
import package::eye::io::EyeOccludedVertexOut;
import package::eye::light::EYE_CENTRE_MM;
import package::eye::light::ambientOcclusion;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::occludedTissueRadiance;
import package::eye::tissue::tissueRelief;
import package::lib::util::hash21Hq;

// Set per pipeline (`createEyeballDraw`): the centroid of the cut end, eye mm.
override NERVE_CUT_X: f32 = 0.0;
override NERVE_CUT_Y: f32 = 0.0;
override NERVE_CUT_Z: f32 = -40.0;

// Linear albedo: myelinated fascicles cream-yellow, septa greyer and pinker [M].
const FASCICLE_ALBEDO = vec3<f32>(0.70, 0.63, 0.43);
const SEPTUM_ALBEDO = vec3<f32>(0.46, 0.38, 0.32);
// Fascicles ~0.25 mm across [M: several hundred in a ~3 mm nerve]; septa ~30 um [M].
const FASCICLE_MM: f32 = 0.25;
const SEPTUM_MM: f32 = 0.03;
const FASCICLE_RELIEF_MM: f32 = 0.01;
// Lobe (rad), F0, film, anisotropy: a fresh, moist cut [M].
const NERVE_CUT_SURFACE = vec4<f32>(0.2, 0.03, 0.5, 0.0);
const WORLD_UP = vec3<f32>(0.0, 1.0, 0.0);

// Distance to the nearest cell border (F2 - F1 over 3 x 3 jittered points), in cells.
fn cellBorder(point: vec2<f32>) -> f32 {
  let cell = floor(point);
  var nearest = vec2<f32>(8.0);
  for (var row = -1; row <= 1; row++) {
    for (var column = -1; column <= 1; column++) {
      let neighbour = cell + vec2<f32>(f32(column), f32(row));
      let seed = neighbour + vec2<f32>(hash21Hq(neighbour), hash21Hq(neighbour + vec2<f32>(17.0, 31.0)));
      let distance = length(point - seed);
      nearest = select(vec2<f32>(nearest.x, min(nearest.y, distance)), vec2<f32>(distance, nearest.x), distance < nearest.x);
    }
  }
  return nearest.y - nearest.x;
}

@fragment
fn fs(in: EyeOccludedVertexOut) -> @location(0) vec4<f32> {
  let nerveEnd = nerveEndMm(in.positionMm, vec3<f32>(NERVE_CUT_X, NERVE_CUT_Y, NERVE_CUT_Z));
  if (cutAway(in.positionMm, in.clip.xy) || endFaded(nerveEnd, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let normal = cutBevel(point, normalize(in.normal));
  let view = normalize(point - eye.cameraPosMm);
  let axis = normalize(vec3<f32>(NERVE_CUT_X, NERVE_CUT_Y, NERVE_CUT_Z) - EYE_CENTRE_MM);
  let side = normalize(cross(axis, WORLD_UP));
  let fromCentre = point - EYE_CENTRE_MM;
  let section = vec2<f32>(dot(fromCentre, side), dot(fromCentre, cross(side, axis)));
  let footprintMm = length(abs(dpdxFine(point)) + abs(dpdyFine(point)));
  let fade = detailFade(FASCICLE_MM, footprintMm);
  let borderMm = cellBorder(section / FASCICLE_MM) * FASCICLE_MM;
  // Septa drawn at least a pixel wide, so they thin into a tint instead of breaking up.
  let septum = (1.0 - smoothstep(SEPTUM_MM, SEPTUM_MM + footprintMm, borderMm)) * fade;
  let relief = tissueRelief(point, normal, FASCICLE_RELIEF_MM * min(borderMm / FASCICLE_MM, 0.5) * fade);
  let tissue = Tissue(mix(FASCICLE_ALBEDO, SEPTUM_ALBEDO, septum), NERVE_CUT_SURFACE.x, NERVE_CUT_SURFACE.y, NERVE_CUT_SURFACE.z, NERVE_CUT_SURFACE.w, side);
  let radiance = occludedTissueRadiance(point, normal, relief, view, tissue, length(fwidth(relief)),
    ambientOcclusion(in.occlusion));
  return vec4<f32>(radiance, 1.0);
}
