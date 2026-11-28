// eye/nerveSheathFragment.wesl — the optic nerve's dural sheath: off-white, matte and fibrous,
// fibres running along the nerve and a few fine vessels on it; at its foot it turns into the
// sclera's own shading, so the graft shows no seam. The nerve runs about radially from the globe
// centre toward its cut end (`NERVE_CUT_*`, from the mesh), so "along" is the distance past the
// globe and the fibres are noise over the cross-section plane: constant along the axis, streaks.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::EYE_CENTRE_MM;
import package::eye::light::GLOBE_RADIUS_MM;
import package::eye::sclera::scleraMap;
import package::eye::sclera::scleraMapUv;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraSampler;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::tissueRadiance;
import package::eye::tissue::tissueRelief;
import package::eye::tissue::valueNoise;

// Set per pipeline (`createEyeballDraw`): the centroid of the nerve's cut end, eye mm.
override NERVE_CUT_X: f32 = 0.0;
override NERVE_CUT_Y: f32 = 0.0;
override NERVE_CUT_Z: f32 = -40.0;

// Linear albedo: dura mater, off-white [M]; its fine vessels a dark venous red [M].
const DURA_ALBEDO = vec3<f32>(0.50, 0.46, 0.40);
const VESSEL_ALBEDO = vec3<f32>(0.28, 0.05, 0.04);
// Collagen fibre bundles ~0.12 mm across [M], drifting over ~5 mm along.
const FIBRE_MM: f32 = 0.12;
const FIBRE_DRIFT_MM: f32 = 5.0;
const FIBRE_RELIEF_MM: f32 = 0.012;
// Vessels: contours of a noise ~1.5 mm across, ~40 um wide [M], kept where a coarser noise is high.
const VESSEL_SPACING_MM: f32 = 1.5;
const VESSEL_MEANDER_MM: f32 = 7.0;
const VESSEL_WIDTH_MM: f32 = 0.04;
const VESSEL_PATCH_MM: f32 = 3.0;
const VESSEL_SHARE: f32 = 0.8;
// Sheath to sclera from 0.3 to 2 mm past the globe's surface.
const FOOT_BLEND_MM = vec2<f32>(2.0, 0.3);
const NO_PERIOD: f32 = 65536.0;
const WORLD_UP = vec3<f32>(0.0, 1.0, 0.0);

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let normal = cutBevel(point, normalize(in.normal));
  let view = normalize(point - eye.cameraPosMm);
  let axis = normalize(vec3<f32>(NERVE_CUT_X, NERVE_CUT_Y, NERVE_CUT_Z) - EYE_CENTRE_MM);
  let side = normalize(cross(axis, WORLD_UP));
  let fromCentre = point - EYE_CENTRE_MM;
  let section = vec2<f32>(dot(fromCentre, side), dot(fromCentre, cross(side, axis)));
  let alongMm = length(fromCentre) - GLOBE_RADIUS_MM;
  let footprintMm = length(abs(dpdxFine(point)) + abs(dpdyFine(point)));

  let fibreFade = detailFade(FIBRE_MM, footprintMm);
  let fibres = valueNoise(section / FIBRE_MM + vec2<f32>(0.0, alongMm / FIBRE_DRIFT_MM), NO_PERIOD);
  let relief = tissueRelief(point, normal, FIBRE_RELIEF_MM * fibres * fibreFade);
  let spread = length(fwidth(relief));
  let vesselField = valueNoise(section / VESSEL_SPACING_MM + vec2<f32>(alongMm / VESSEL_MEANDER_MM, 3.7), NO_PERIOD);
  let vesselHalfWidth = 0.5 * VESSEL_WIDTH_MM / VESSEL_SPACING_MM;
  let onVessel = 1.0 - smoothstep(vesselHalfWidth, vesselHalfWidth + fwidth(vesselField), abs(vesselField - 0.5));
  let scleraTexel = textureSample(scleraMap, scleraSampler, scleraMapUv(point));

  let patches = smoothstep(0.45, 0.6, valueNoise(section / VESSEL_PATCH_MM + vec2<f32>(alongMm / VESSEL_PATCH_MM, 9.1), NO_PERIOD));
  let vessel = VESSEL_SHARE * onVessel * patches * min(1.0, VESSEL_WIDTH_MM / footprintMm);
  let albedo = mix(DURA_ALBEDO * (0.88 + 0.24 * fibres * fibreFade), VESSEL_ALBEDO, vessel);
  let fibreDir = axis - normal * dot(axis, normal);
  let tissue = Tissue(albedo, 0.35, 0.03, 0.2, 0.4, select(side, normalize(fibreDir), length(fibreDir) > 1e-4));
  let radiance = tissueRadiance(point, normal, relief, view, tissue, spread);
  let onGlobe = scleraRadiance(point, normal, normal, view, scleraTexel, footprintMm, spread);
  return vec4<f32>(mix(radiance, onGlobe, smoothstep(FOOT_BLEND_MM.x, FOOT_BLEND_MM.y, alongMm)), 1.0);
}
