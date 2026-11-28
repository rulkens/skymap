// eye/retinaPatch.wesl — where the OCT patch's disc lies (`buildRetinaLayersMesh`, radius and blend
// mirrored from `EYE_RETINA_PATCH_*`, parity test), for the patch's fragment: whether a point is
// inside its solid, and the rim ring's grade from the patch's own look into the retina map's, the
// one the retina mesh outside the disc shows (retinaFragment.wesl, which leaves the patch its disc).

import package::eye::retina::CENTRE_Z_MM;
import package::eye::retina::EDGE_PSI_RAD;
import package::eye::retina::retinaChart;
import package::eye::retina::retinaMaterialMap;
import package::eye::retina::retinaReflectance;
import package::eye::retina::retinaReliefMap;
import package::eye::retinaLayers::SCAN_PIT_X;
import package::eye::retinaLayers::SCAN_PIT_Y;
import package::eye::retinaLayers::SCAN_PX_MM;
import package::eye::retinaLayers::scanTexel;
import package::eye::retinaLayers::scanVolume;
import package::eye::sclera::scleraSampler;
import package::eye::tissue::Tissue;

const PATCH_RADIUS_MM: f32 = 1.35;
const PATCH_BLEND_MM: f32 = 0.2;
// Far from the ora: the retina map at full weight (oraSerrata.wesl `retinaShare`).
const FULL_RETINA: f32 = 1.0;

// How far out from the pit a scan texel lies along the wall, mm.
fn patchRadiusMm(texel: vec3<f32>) -> f32 {
  return length(texel.xy - vec2<f32>(SCAN_PIT_X, SCAN_PIT_Y)) * SCAN_PX_MM;
}

// Inside the disc and between the scan's top row and the volume's last (the patch's floor): the
// span a cut plane point must lie in for the patch's section to stand in for the cut face there.
// Until the volume lands its 1-texel stand-in leaves no span, so the cut face shows meanwhile.
fn retinaPatchHolds(point: vec3<f32>) -> bool {
  let texel = scanTexel(point);
  let floorRow = f32(textureDimensions(scanVolume).z) - 1.0;
  return patchRadiusMm(texel) <= PATCH_RADIUS_MM && texel.z >= 0.0 && texel.z <= floorRow;
}

// The ILM seen from the vitreous, across the rim ring: its albedo grades into the retina map's
// reflectance and its film fades, so at the rim it is the retina mesh's look. Two map reads, in the
// ring only, their mip from the pixel's footprint (`footprintMm`) over the map's texel there.
fn retinaPatchRim(tissue: Tissue, point: vec3<f32>, texel: vec3<f32>, footprintMm: f32) -> Tissue {
  let rim = smoothstep(PATCH_RADIUS_MM - PATCH_BLEND_MM, PATCH_RADIUS_MM, patchRadiusMm(texel));
  if (rim <= 0.0) {
    return tissue;
  }
  let chart = retinaChart(point);
  let mapTexelMm = 2.0 * EDGE_PSI_RAD * length(point - vec3<f32>(0.0, 0.0, CENTRE_Z_MM))
    / f32(textureDimensions(retinaMaterialMap).x);
  let lod = log2(max(footprintMm / mapTexelMm, 1.0));
  let material = textureSampleLevel(retinaMaterialMap, scleraSampler, chart.uv, lod);
  let relief = textureSampleLevel(retinaReliefMap, scleraSampler, chart.uv, lod);
  var graded = tissue;
  graded.albedo = mix(tissue.albedo, retinaReflectance(material, relief, FULL_RETINA), rim);
  graded.film = tissue.film * (1.0 - rim);
  return graded;
}
