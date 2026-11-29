// eye/oraSerrata.wesl — the retina's scalloped end on the pars plana, its teeth at the retina mesh's
// front rim (`ORA_Z_MM`), its bays behind; the retina and ciliary fragments both colour from here,
// so nothing steps at the seam. Lengths along z: the wall runs within 20 degrees of the axis.

import package::lib::math::TAU;
import package::lib::util::hash21Hq;

const DENTATE_COUNT: f32 = 24.0; // teeth round the eye [S: 20-30, Duane's Foundations vol. 1 ch. 19]
// Tip to bay floor, temporal and nasal (+x, right eye): 0.7-0.8 mm nasally [S: Duane's ch. 19],
// blunter temporally [S: Duane's ch. 13], so 0.5 mm [M].
const BAY_DEPTH_MM = vec2<f32>(0.5, 0.8);
// Each bay deeper or shallower, the teeth unevenly spaced [S: Duane's ch. 19], [M] sizes.
const BAY_DEPTH_SPREAD: f32 = 0.4;
const TOOTH_WANDER = vec2<f32>(0.25, 0.12);
// The retina thins to one epithelium over ~280 um [S: Lumic], from a thin periphery: 0.5 mm [M].
const RETINA_THINNING_MM: f32 = 0.5;
// The pars plana at the ora, linear [M]: darker than the fundus rim (0.060, 0.015, 0.008 in
// retina-material.png's outer ring), so the teeth read without a step.
const ORA_ALBEDO = vec3<f32>(0.040, 0.018, 0.011);

// mm behind the seam of the retina's edge on this meridian: 0 at a tooth's tip, the bay's depth
// halfway between two. The wander's frequencies are integers, so it meets itself round the eye.
fn oraBayMm(point: vec3<f32>) -> f32 {
  let angle = atan2(point.y, point.x);
  let toothAt = angle / TAU * DENTATE_COUNT + TOOTH_WANDER.x * sin(3.0 * angle + 1.3)
    + TOOTH_WANDER.y * sin(7.0 * angle + 4.1);
  let tooth = floor(toothAt);
  let across = 2.0 * (toothAt - tooth) - 1.0;
  let wrapped = tooth - DENTATE_COUNT * floor(tooth / DENTATE_COUNT);
  let spread = 1.0 + BAY_DEPTH_SPREAD * (2.0 * hash21Hq(vec2<f32>(wrapped, 23.0)) - 1.0);
  let nasal = 0.5 + 0.5 * point.x / max(length(point.xy), 1e-6);
  return mix(BAY_DEPTH_MM.x, BAY_DEPTH_MM.y, nasal) * spread * (1.0 - across * across);
}

// The retina's share of the colour, 0 before its edge to 1 behind (`oraZMm` the seam); uniform flow.
fn retinaShare(point: vec3<f32>, oraZMm: f32) -> f32 {
  let behindEdgeMm = oraZMm - oraBayMm(point) - point.z;
  return smoothstep(-fwidth(behindEdgeMm), RETINA_THINNING_MM, behindEdgeMm);
}
