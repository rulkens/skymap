// eye/nerveSheathFragment.wesl — the optic nerve's dural sheath: one read of its map (grown with
// the sclera's by growScleraVessels.py: fibres along the nerve, the posterior ciliary arteries),
// encoded as the sclera map is and shaded as the sclera is: the dura is the same collagen and runs
// into it. The map carries the sclera's white and vessels on over the foot, so the seam shows
// nothing. Its chart (nerveSheathChart.py; eye_reference.py builds the same) is a function of
// position: u = angle round a straight axis inside the nerve / 2 pi + 0.5, v from t - rho, the
// distance along that axis less the distance off it, so it runs on over the foot onto the globe.
// Up the nerve the tear film's sheen gives way to the dura's matte, ramped by the distance from
// the globe centre, so the foot shows no seam. Its far end fades by the distance to the nerve's
// cut end (clip.wesl `endFaded`, `nerveEndMm`).

import package::eye::clip::backHidden;
import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::endFaded;
import package::eye::clip::nerveEndMm;
import package::eye::io::eye;
import package::eye::io::EyeOccludedVertexOut;
import package::eye::iris::irisSampler;
import package::eye::light::EYE_CENTRE_MM;
import package::eye::light::ambientOcclusion;
import package::eye::light::scleraDiffuse;
import package::eye::sclera::ROUGHNESS_PER_SPREAD;
import package::eye::sclera::scleraReliefNormal;
import package::eye::sclera::scleraSheen;
import package::eye::sclera::tearFilm;
import package::lib::math::TAU;

@group(0) @binding(10) var nerveSheathMap: texture_2d<f32>;

// The chart, from eye/nerve-sheath.json (`nerveSheathChartConstants`), eye mm.
override SHEATH_ORIGIN_X: f32 = 0.0;
override SHEATH_ORIGIN_Y: f32 = 0.0;
override SHEATH_ORIGIN_Z: f32 = -24.0;
override SHEATH_AXIS_X: f32 = 0.0;
override SHEATH_AXIS_Y: f32 = 0.0;
override SHEATH_AXIS_Z: f32 = -1.0;
override SHEATH_REF_X: f32 = 1.0;
override SHEATH_REF_Y: f32 = 0.0;
override SHEATH_REF_Z: f32 = 0.0;
override SHEATH_V_MIN: f32 = -10.0;
override SHEATH_V_MAX: f32 = 25.0;
// Alpha decodes to relief as alpha * range: wider than the sclera's, so the arteries stay round.
override SHEATH_RELIEF_RANGE_MM: f32 = 0.06;
// The sclera's film blur to the dura's (rad) over this distance from the globe centre (mm).
override SHEATH_DRY_FROM_MM: f32 = 12.7;
override SHEATH_DRY_TO_MM: f32 = 15.0;
override DURA_BLUR: f32 = 0.2;
// The nerve's cut end (`nerveEndConstants`), eye mm.
override NERVE_CUT_X: f32 = 0.0;
override NERVE_CUT_Y: f32 = 0.0;
override NERVE_CUT_Z: f32 = -40.0;

fn sheathMapUv(point: vec3<f32>) -> vec2<f32> {
  let axis = vec3<f32>(SHEATH_AXIS_X, SHEATH_AXIS_Y, SHEATH_AXIS_Z);
  let reference = vec3<f32>(SHEATH_REF_X, SHEATH_REF_Y, SHEATH_REF_Z);
  let fromOrigin = point - vec3<f32>(SHEATH_ORIGIN_X, SHEATH_ORIGIN_Y, SHEATH_ORIGIN_Z);
  let along = dot(fromOrigin, axis);
  let off = fromOrigin - along * axis;
  let angle = atan2(dot(off, cross(axis, reference)), dot(off, reference));
  return vec2<f32>(angle / TAU + 0.5, (along - length(off) - SHEATH_V_MIN) / (SHEATH_V_MAX - SHEATH_V_MIN));
}

// u's screen derivative, taken from u + 0.5 where u jumps at the seam (u = 0 = 1, the
// temporal side), so the mip there is the neighbours', not the smallest.
fn seamless(slope: f32, slopeTurned: f32) -> f32 {
  return select(slope, slopeTurned, abs(slopeTurned) < abs(slope));
}

@fragment
fn fs(in: EyeOccludedVertexOut, @builtin(front_facing) front: bool) -> @location(0) vec4<f32> {
  let nerveEnd = nerveEndMm(in.positionMm, vec3<f32>(NERVE_CUT_X, NERVE_CUT_Y, NERVE_CUT_Z));
  if (cutAway(in.positionMm, in.clip.xy) || endFaded(nerveEnd, in.clip.xy) || backHidden(nerveEnd, front)) {
    discard;
  }
  let normal = cutBevel(in.positionMm, select(-normalize(in.normal), normalize(in.normal), front));
  let view = normalize(in.positionMm - eye.cameraPosMm);
  let uv = sheathMapUv(in.positionMm);
  let turned = fract(uv.x + 0.5);
  let uvDx = vec2<f32>(seamless(dpdxFine(uv.x), dpdxFine(turned)), dpdxFine(uv.y));
  let uvDy = vec2<f32>(seamless(dpdyFine(uv.x), dpdyFine(turned)), dpdyFine(uv.y));
  // The iris sampler: u wraps, v clamps, as this map needs.
  let texel = textureSampleGrad(nerveSheathMap, irisSampler, uv, uvDx, uvDy);
  let pointDx = dpdxFine(in.positionMm);
  let pointDy = dpdyFine(in.positionMm);
  let height = texel.a * SHEATH_RELIEF_RANGE_MM;
  let relief = scleraReliefNormal(normal, pointDx, pointDy, dpdxFine(height), dpdyFine(height));
  let footprintMm = length(abs(pointDx) + abs(pointDy));
  // scleraRadiance, its film drying: the blur widens to the dura's and the waves still.
  let film = tearFilm(in.positionMm, relief, footprintMm);
  let dry = smoothstep(SHEATH_DRY_FROM_MM, SHEATH_DRY_TO_MM, length(in.positionMm - EYE_CENTRE_MM));
  let blur = mix(film.blur, DURA_BLUR, dry);
  let widened = length(fwidth(relief)) * ROUGHNESS_PER_SPREAD;
  let occlusion = ambientOcclusion(in.occlusion);
  let sheen = scleraSheen(in.positionMm, normalize(mix(film.normal, relief, dry)), view, sqrt(blur * blur + widened * widened),
    occlusion);
  return vec4<f32>(scleraDiffuse(in.positionMm, normal, relief, texel.rgb, occlusion) + sheen, 1.0);
}
