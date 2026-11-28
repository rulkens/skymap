// eye/oraSerrata.wesl — the ora serrata, where the retina ends on the ciliary body's pars plana: a
// scalloped margin of dentate processes (teeth pointing forward) with oral bays between them, deeper
// nasally. The retina's teeth reach the mesh seam (`ORA_Z_MM`, the retina mesh's front rim, from
// `oraSerrataZMm`); its bays lie behind it, painted as pars plana. retinaFragment and
// ciliaryFragment both take their colour here, so nothing steps at the seam. Lengths are taken
// along z: the wall there runs within 20 degrees of the axis.

import package::lib::math::TAU;
import package::lib::util::hash21Hq;

// Dentate processes round the eye [S: 20-30, Duane's Foundations vol. 1 ch. 19].
const DENTATE_COUNT: f32 = 24.0;
// Tooth tip to bay floor: 0.7-0.8 mm nasally [S: Duane's ch. 19]; temporally the teeth are blunter
// [S: Duane's ch. 13], so 0.5 mm there [M]. +x is nasal (right eye).
const BAY_DEPTH_MM = vec2<f32>(0.5, 0.8);
// Each bay a little deeper or shallower, and the teeth unevenly spaced [S: Duane's ch. 19], [M] sizes.
const BAY_DEPTH_SPREAD: f32 = 0.4;
const TOOTH_WANDER = vec2<f32>(0.25, 0.12);
// The retina thins to the pars plana's single epithelium over ~280 um behind its edge [S: Lumic],
// and the far periphery is thin already: its colour comes in over 0.5 mm [M].
const RETINA_THINNING_MM: f32 = 0.5;
// Linear albedo of the pars plana at the ora [M]: a shade browner and darker than the fundus rim
// (0.060, 0.015, 0.008 in retina-material.png's outer ring), so the teeth read without a step.
const ORA_ALBEDO = vec3<f32>(0.040, 0.018, 0.011);

// How far behind the seam the retina's edge lies on this meridian, mm: 0 at a tooth's tip, the
// bay's depth halfway between two (rounded bays, pointed teeth).
fn oraBayMm(point: vec3<f32>) -> f32 {
  let angle = atan2(point.y, point.x);
  // Integer frequencies, so the wander meets itself round the eye.
  let toothAt = angle / TAU * DENTATE_COUNT + TOOTH_WANDER.x * sin(3.0 * angle + 1.3)
    + TOOTH_WANDER.y * sin(7.0 * angle + 4.1);
  let tooth = floor(toothAt);
  let across = 2.0 * (toothAt - tooth) - 1.0;
  let wrapped = tooth - DENTATE_COUNT * floor(tooth / DENTATE_COUNT);
  let spread = 1.0 + BAY_DEPTH_SPREAD * (2.0 * hash21Hq(vec2<f32>(wrapped, 23.0)) - 1.0);
  let nasal = 0.5 + 0.5 * point.x / max(length(point.xy), 1e-6);
  return mix(BAY_DEPTH_MM.x, BAY_DEPTH_MM.y, nasal) * spread * (1.0 - across * across);
}

// The retina's share of a point's colour: 0 in front of its edge, rising to 1 as it thickens behind.
// `oraZMm` is the seam. Takes a screen derivative: call in uniform flow.
fn retinaShare(point: vec3<f32>, oraZMm: f32) -> f32 {
  let behindEdgeMm = oraZMm - oraBayMm(point) - point.z;
  return smoothstep(-fwidth(behindEdgeMm), RETINA_THINNING_MM, behindEdgeMm);
}
