// eye/scleraFragment.wesl — the white of the eye: one sclera map read per pixel, shaded in
// eye/sclera.wesl. The cornea's limbus band ends in exactly this shading, so the seam has nothing
// to show (the map carries no relief that near the limbus, and the band has none).

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::sclera::scleraMap;
import package::eye::sclera::scleraMapUv;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraReliefMm;
import package::eye::sclera::scleraReliefNormal;
import package::eye::sclera::scleraSampler;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let normal = cutBevel(in.positionMm, normalize(in.normal));
  let view = normalize(in.positionMm - eye.cameraPosMm);
  let texel = textureSample(scleraMap, scleraSampler, scleraMapUv(in.positionMm));
  let pointDx = dpdxFine(in.positionMm);
  let pointDy = dpdyFine(in.positionMm);
  let height = scleraReliefMm(texel);
  let relief = scleraReliefNormal(normal, pointDx, pointDy, dpdxFine(height), dpdyFine(height));
  let footprintMm = length(abs(pointDx) + abs(pointDy));
  let radiance = scleraRadiance(in.positionMm, normal, relief, view, texel, footprintMm, length(fwidth(relief)));
  return vec4<f32>(radiance, 1.0);
}
