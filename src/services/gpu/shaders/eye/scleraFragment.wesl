// eye/scleraFragment.wesl — the white of the eye: three sclera map reads per pixel (scleraLayers),
// shaded in eye/sclera.wesl. The cornea's limbus band ends in exactly this shading, so the seam has nothing
// to show (the map carries no relief that near the limbus, and the band has none); the muscles'
// baked occlusion is nil there.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeOccludedVertexOut;
import package::eye::light::ambientOcclusion;
import package::eye::sclera::scleraLayers;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraReliefNormal;

@fragment
fn fs(in: EyeOccludedVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let normal = cutBevel(in.positionMm, normalize(in.normal));
  let view = normalize(in.positionMm - eye.cameraPosMm);
  let layers = scleraLayers(in.positionMm, normal, view);
  let pointDx = dpdxFine(in.positionMm);
  let pointDy = dpdyFine(in.positionMm);
  let height = layers.reliefMm;
  let relief = scleraReliefNormal(normal, pointDx, pointDy, dpdxFine(height), dpdyFine(height));
  let footprintMm = length(abs(pointDx) + abs(pointDy));
  let radiance = scleraRadiance(in.positionMm, normal, relief, view, layers.texel, footprintMm, length(fwidth(relief)),
    ambientOcclusion(in.occlusion));
  return vec4<f32>(radiance, 1.0);
}
