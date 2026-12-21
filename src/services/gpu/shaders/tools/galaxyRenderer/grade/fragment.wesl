// grade/fragment.wesl — saturation, vignette and the optional gamma encode (see io.wesl).

import package::lib::fullscreenTri::FullscreenOut;
import package::tools::galaxyRenderer::grade::io::{gradeSampler, gradeSource, gradeParams};

@fragment
fn fs(frag: FullscreenOut) -> @location(0) vec4<f32> {
  var color = textureSample(gradeSource, gradeSampler, frag.uv).rgb;

  // Saturation about Rec.709 luma: 0 = greyscale, 1 = untouched, >1 pushes.
  let luma = dot(color, vec3<f32>(0.2126, 0.7152, 0.0722));
  color = mix(vec3<f32>(luma), color, gradeParams.x);

  // Vignette: a smooth radial darkening from 35% to 85% of the half-diagonal.
  let dist = distance(frag.uv, vec2<f32>(0.5, 0.5));
  color = color * (1.0 - gradeParams.y * smoothstep(0.35, 0.85, dist));

  if (gradeParams.z > 0.5) { color = pow(color, vec3<f32>(1.0 / 2.2)); }

  return vec4<f32>(color, 1.0);
}
