// additiveUpsample/extinctedFragment.wesl — fragment.wesl's blit, dimmed and reddened by the dust's
// full column at this pixel (lib/extinction.wesl): for a glow that lies behind all the measured
// dust, the Milky Way's. One load and one exp per pixel; under the τ = 0 placeholder T is exactly
// 1, so the glow is bit for bit the plain blit. Alpha stays: it is coverage, not light.

import package::lib::fullscreenTri::FullscreenOut;
import package::additiveUpsample::lowPass::upsampleLowPass;
import package::lib::extinction::extinctionTauColumn;
import package::lib::extinction::extinctionT;

@group(0) @binding(0) var offscreenTex: texture_2d<f32>;
@group(0) @binding(1) var offscreenSampler: sampler;
@group(1) @binding(0) var extinctionRow: texture_2d<u32>;
@group(1) @binding(1) var<uniform> extinctionKRgb: vec3<f32>;

@fragment
fn fs(in: FullscreenOut) -> @location(0) vec4<f32> {
  let glow = upsampleLowPass(offscreenTex, offscreenSampler, in.uv);
  // Clamped: the placeholder is 1×1, and the row is smaller than the screen.
  let size = textureDimensions(extinctionRow);
  let pixel = min(vec2u(in.uv * vec2f(size)), size - 1u);
  let tau = extinctionTauColumn(textureLoad(extinctionRow, pixel, 0));
  return vec4<f32>(glow.rgb * extinctionT(tau, extinctionKRgb), glow.a);
}
