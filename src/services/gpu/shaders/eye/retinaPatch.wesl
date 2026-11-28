// eye/retinaPatch.wesl — where the OCT patch's disc lies (`buildRetinaLayersMesh`, radius mirrored
// from `EYE_RETINA_PATCH_RADIUS_MM`, parity test), for the patch's fragment: whether a point is
// inside its solid, and the albedo of its top, the retina map's, as the retina mesh outside the
// disc shows it, under the scan's capillaries (retinaFragment.wesl, which leaves the patch its disc).

import package::eye::retina::CENTRE_Z_MM;
import package::eye::retina::EDGE_PSI_RAD;
import package::eye::retina::retinaChart;
import package::eye::retina::retinaMaterialMap;
import package::eye::retina::retinaReflectance;
import package::eye::retina::retinaReliefMap;
import package::eye::retinaLayers::SCAN_PIT_X;
import package::eye::retinaLayers::SCAN_PIT_Y;
import package::eye::retinaLayers::SCAN_PX_MM;
import package::eye::retinaLayers::bloodTransmittance;
import package::eye::retinaLayers::capillaryColumnMm;
import package::eye::retinaLayers::scanLod;
import package::eye::retinaLayers::scanTexel;
import package::eye::retinaLayers::scanVolume;
import package::eye::sclera::scleraSampler;

const PATCH_RADIUS_MM: f32 = 1.35;
// Far from the ora: the retina map at full weight (oraSerrata.wesl `retinaShare`).
const FULL_RETINA: f32 = 1.0;
// The capillaries fade out over the disc's outer ring, so its edge never shows: the fundus photo
// round it has none at this scale [M].
const CAPILLARY_FADE_MM: f32 = 0.2;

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

// The ILM's albedo seen from the vitreous: the nearly clear retina over the fundus, which is the
// retina map's reflectance there, so the disc top is the same tissue as the mesh round it and only
// its shape is the scan's, seen through the scan's capillaries: their blood, crossed twice, both
// plexuses. Two map reads, their mip from the pixel's footprint (`footprintMm`) over the map's
// texel there, and one flow read.
fn retinaPatchTop(point: vec3<f32>, footprintMm: f32) -> vec3<f32> {
  let chart = retinaChart(point);
  let mapTexelMm = 2.0 * EDGE_PSI_RAD * length(point - vec3<f32>(0.0, 0.0, CENTRE_Z_MM))
    / f32(textureDimensions(retinaMaterialMap).x);
  let lod = log2(max(footprintMm / mapTexelMm, 1.0));
  let material = textureSampleLevel(retinaMaterialMap, scleraSampler, chart.uv, lod);
  let relief = textureSampleLevel(retinaReliefMap, scleraSampler, chart.uv, lod);
  let texel = scanTexel(point);
  let fade = 1.0 - smoothstep(PATCH_RADIUS_MM - CAPILLARY_FADE_MM, PATCH_RADIUS_MM, patchRadiusMm(texel));
  let column = capillaryColumnMm(texel, scanLod(footprintMm));
  return retinaReflectance(material, relief, FULL_RETINA) * bloodTransmittance(2.0 * fade * (column.x + column.y));
}
