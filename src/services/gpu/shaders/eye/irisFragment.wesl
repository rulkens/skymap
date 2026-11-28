// eye/irisFragment.wesl — the iris mesh's front (vertexIris.wesl), seen through a cut or from
// inside: the traced iris itself, so the two never differ. Its point stands in for the trace's
// profile hit and the view ray for the aqueous ray, and `irisSample` reads the map there through
// the same pupil remap, parallax and relief slope; inward of the roll's join `rollAlbedo` wraps it
// into the ruff as the trace's rim does. Only the light is the tissue's (tissue.wesl): matte, moist
// stroma with a faint sheen along its radial fibres. Two iris reads per pixel (relief, colour),
// one more on the roll's band; the remap's uniform reads as the trace's.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::iris::IRIS_RELIEF_SHADING;
import package::eye::iris::irisRootShade;
import package::eye::iris::irisSample;
import package::eye::iris::rollAlbedo;
import package::eye::optics::rollJoinRadius;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;

// The stroma under the aqueous [M]: a soft lobe, little reflectance (no tear film over it), and a
// slight stretch across its radial fibres, the collagen's grain.
const STROMA_ROUGHNESS: f32 = 0.35;
const STROMA_F0: f32 = 0.02;
const STROMA_ANISOTROPY: f32 = 0.25;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let view = normalize(point - eye.cameraPosMm);
  let outward = cutBevel(point, normalize(in.normal));
  let normal = select(outward, -outward, dot(outward, view) > 0.0);
  // Derivatives first, in uniform flow.
  let iris = irisSample(point, view);
  // The map's relief is a height over the iris plane; the side it is seen from sets its sign.
  let relief = normalize(normal - sign(normal.z) * IRIS_RELIEF_SHADING * vec3<f32>(iris.reliefSlope, 0.0));
  let spread = length(fwidth(relief));

  var albedo = iris.texel.rgb * irisRootShade(iris.radiusMm);
  if (iris.profileRadiusMm < rollJoinRadius()) {
    albedo = rollAlbedo(point, iris.gradients);
  }
  let radial = vec3<f32>(point.xy / max(length(point.xy), 1e-6), 0.0);
  let fibre = radial - relief * dot(radial, relief);
  let tissue = Tissue(albedo, STROMA_ROUGHNESS, STROMA_F0, 0.0, STROMA_ANISOTROPY,
    select(radial, normalize(fibre), length(fibre) > 1e-4));
  return vec4<f32>(tissueRadiance(point, normal, relief, view, tissue, spread), 1.0);
}
