// eye/irisFragment.wesl — the iris mesh's front (vertexIris.wesl), seen through a cut or from
// inside: the traced iris itself, so the two never differ. Its point stands in for the trace's
// profile hit and the view ray for the aqueous ray, and `irisSample` reads the map there through
// the same pupil remap, parallax and relief slope; inward of the roll's join `rollAlbedo` wraps it
// round the lip as the trace's rim does. Both shade by `stromaRadiance`; only the normal is the
// mesh's, so the cut's rounded edge shows. Two iris reads per pixel (relief, colour) and three for
// the relief's shadow, or one more on the roll's band; the remap's uniform reads as the trace's.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::iris::IRIS_RELIEF_SHADING;
import package::eye::iris::irisRootShade;
import package::eye::iris::irisSample;
import package::eye::iris::reliefVisibility;
import package::eye::iris::rollAlbedo;
import package::eye::iris::stromaRadiance;
import package::eye::optics::rollJoinRadius;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let view = normalize(point - eye.cameraPosMm);
  // The front faces the cornea, whichever side the camera is on: its light comes from there.
  let outward = cutBevel(point, normalize(in.normal));
  // Derivatives first, in uniform flow.
  let iris = irisSample(point, view);
  if (iris.profileRadiusMm < rollJoinRadius()) {
    return vec4<f32>(stromaRadiance(point, outward, rollAlbedo(point, iris.gradients), 1.0), 1.0);
  }
  let relief = normalize(outward - IRIS_RELIEF_SHADING * vec3<f32>(iris.reliefSlope, 0.0));
  let albedo = iris.texel.rgb * irisRootShade(iris.radiusMm);
  return vec4<f32>(stromaRadiance(iris.point, relief, albedo, reliefVisibility(iris)), 1.0);
}
