// bubblePresent/fragment.wesl — a SHELL, not a filled disc: the catalog
// places up to ~240 overlapping bubbles/cavities across one galaxy, and a
// filled disc turns a crowded field into one indistinguishable blob. Alpha
// peaks at the quad's own |uv| == 1 (the placement's world radius) and
// falls off both inward and outward — the same "band around a ring" idiom
// as structureMarker/ring.wesl, but camera-facing rather than world-plane-
// facing (a bubble has no orientation to be plane-aligned to).

import package::milkyWay::field::bubblePresent::io::VsOut;
import package::milkyWay::field::io::uniforms;

// Violet for a relic bubble (old, swept-out), cyan for an actively-blown HII
// cavity; relics also get a dashed rim so violet stays apart from the ISM
// map's magenta activity channel.
const RELIC_COLOR: vec3<f32> = vec3<f32>(0.6, 0.35, 1.0);
const CAVITY_COLOR: vec3<f32> = vec3<f32>(0.2, 0.9, 1.0);
const RELIC_DASHES: f32 = 24.0;
const TAU: f32 = 6.2831853;
// Half-width, in UV units, of the solid core of the ring band and of its
// falloff — mirrors structureMarker/ring.wesl's bandInner/bandOuter, just
// without that shader's pixel-exact AA (a debug overlay has no need for it).
const SHELL_INNER: f32 = 0.08;
const SHELL_OUTER: f32 = 0.55;

@fragment
fn fs(input: VsOut) -> @location(0) vec4<f32> {
  let distFromRing = abs(length(input.uv) - 1.0);
  let isCavity = input.kind > 0.5;
  let dash = select(step(0.5, fract(atan2(input.uv.y, input.uv.x) / TAU * RELIC_DASHES)), 1.0, isCavity);
  let shell = (1.0 - smoothstep(SHELL_INNER, SHELL_OUTER, distFromRing)) * dash;
  let color = select(RELIC_COLOR, CAVITY_COLOR, isCavity);
  // uniforms.bubbleView.x is this view's own crossfade weight (io.wesl's bubbleView
  // doc) — 0 makes every fragment fully transparent, matching the other
  // debug presents' own intensity multiply.
  let intensity = shell * uniforms.bubbleView.x;
  // Alpha 0: additive blend (ADDITIVE_BLEND) sums colour directly; the
  // alpha channel feeds nothing downstream, same convention fieldSplat/fragment.wesl's
  // fs documents for its own return.
  return vec4<f32>(color * intensity, 0.0);
}
