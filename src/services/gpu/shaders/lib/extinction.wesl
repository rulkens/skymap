// lib/extinction.wesl — the extinction row's texel: cumulative τ_V from the eye to 14 fixed
// edges, one byte each (`.xyz`, then the low half of `.w`, nearest first), and the full column in
// the high 16 bits of `.w`. Codes are log1p-scaled. The constants mirror
// 'data/rendering/extinctionSlices.ts', pinned by extinction.parity.test.ts.

const EXTINCTION_SLICE_COUNT: u32 = 14u;
const EXTINCTION_SLICE_EDGES_PC = array<f32, EXTINCTION_SLICE_COUNT>(
  1.0, 2.066079, 4.268682, 8.819435, 18.22165, 37.64737, 77.78244,
  160.7047, 332.0285, 685.9972, 1417.324, 2928.304, 6050.107, 12500.0,
);
const EXTINCTION_TAU_MAX_SLICE: f32 = 12.0;
const EXTINCTION_TAU_MAX_COLUMN: f32 = 30.0;

// WGSL has no log1p/expm1; the 8- and 16-bit codes are far coarser than the f32 loss near 0.
fn extinctionEncode(tau: f32, tauMax: f32, codeMax: f32, dither: f32) -> u32 {
  let scaled = codeMax * log(1.0 + tau) / log(1.0 + tauMax);
  return u32(clamp(floor(scaled + dither + 0.5), 0.0, codeMax));
}

fn extinctionDecode(code: u32, tauMax: f32, codeMax: f32) -> f32 {
  return exp(f32(code) * log(1.0 + tauMax) / codeMax) - 1.0;
}

fn extinctionTauSlice(texel: vec4u, slice: u32) -> f32 {
  let code = (texel[slice / 4u] >> ((slice % 4u) * 8u)) & 0xffu;
  return extinctionDecode(code, EXTINCTION_TAU_MAX_SLICE, 255.0);
}

fn extinctionTauColumn(texel: vec4u) -> f32 {
  return extinctionDecode(texel.w >> 16u, EXTINCTION_TAU_MAX_COLUMN, 65535.0);
}

// Where a distance falls among the edges: edge 0 is the eye (τ 0), 1..14 the slice edges, 15 the
// full column, and τ runs linearly from `near` to `near + 1` by `blend`. A star aggregate resolves
// it once per blob (one log) and decodes it per fragment.
struct ExtinctionBracket {
  near: u32,
  blend: f32,
};

fn extinctionTauEdge(texel: vec4u, edge: u32) -> f32 {
  if (edge == 0u) { return 0.0; }
  if (edge > EXTINCTION_SLICE_COUNT) { return extinctionTauColumn(texel); }
  return extinctionTauSlice(texel, edge - 1u);
}

// τ is monotone in distance, so linear between edges is sound; past the last edge the bracket
// is the column twice. The edges are geometric, so one log finds the bracket.
fn extinctionBracket(eyeDistPc: f32) -> ExtinctionBracket {
  let last = EXTINCTION_SLICE_COUNT - 1u;
  let firstEdge = EXTINCTION_SLICE_EDGES_PC[0];
  if (eyeDistPc >= EXTINCTION_SLICE_EDGES_PC[last]) {
    return ExtinctionBracket(EXTINCTION_SLICE_COUNT + 1u, 0.0);
  }
  if (eyeDistPc < firstEdge) {
    return ExtinctionBracket(0u, max(eyeDistPc, 0.0) / firstEdge);
  }
  let logStep = log(EXTINCTION_SLICE_EDGES_PC[1] / firstEdge);
  let slice = min(u32(log(eyeDistPc / firstEdge) / logStep), last - 1u);
  let nearEdge = EXTINCTION_SLICE_EDGES_PC[slice];
  let farEdge = EXTINCTION_SLICE_EDGES_PC[slice + 1u];
  return ExtinctionBracket(slice + 1u, clamp((eyeDistPc - nearEdge) / (farEdge - nearEdge), 0.0, 1.0));
}

fn extinctionTauIn(texel: vec4u, bracket: ExtinctionBracket) -> f32 {
  let nearTau = extinctionTauEdge(texel, bracket.near);
  return mix(nearTau, extinctionTauEdge(texel, bracket.near + 1u), bracket.blend);
}

fn extinctionT(tau: f32, kRgb: vec3f) -> vec3f {
  return exp(-tau * kRgb);
}

// SCALE_UNITS.MPC_TO_PC: star positions are Mpc. Pinned by starExtinction.parity.test.ts.
const EXTINCTION_PC_PER_MPC: f32 = 1000000.0;
// Rec. 709 luminance as multiples of 2^-16 summing to exactly 1 in any order, so the τ = 0
// placeholder leaves a star's flux and tint bit for bit (starExtinction.parity.test.ts).
const EXTINCTION_LUMA = vec3f(13933.0, 46871.0, 4732.0) / 65536.0;

// What the dust in front of a star leaves of it: `.a` scales its flux, `.rgb` (T over its
// luminance) its tint. One load at `uv` (0..1, y down) of the row, clamped: the placeholder is
// 1×1, and an off-screen star's texel is never seen.
fn extinctionDimAt(row: texture_2d<u32>, uv: vec2f, bracket: ExtinctionBracket, kRgb: vec3f) -> vec4f {
  let size = textureDimensions(row);
  let pixel = min(vec2u(max(uv * vec2f(size), vec2f(0.0))), size - 1u);
  let tau = extinctionTauIn(textureLoad(row, pixel, 0), bracket);
  let transmittance = extinctionT(tau, kRgb);
  let luma = dot(transmittance, EXTINCTION_LUMA);
  return vec4f(transmittance / luma, luma);
}

fn extinctionClipUv(clip: vec4f) -> vec2f {
  return clip.xy / clip.w * vec2f(0.5, -0.5) + 0.5;
}

fn extinctionDim(row: texture_2d<u32>, clip: vec4f, distMpc: f32, kRgb: vec3f) -> vec4f {
  let bracket = extinctionBracket(distMpc * EXTINCTION_PC_PER_MPC);
  return extinctionDimAt(row, extinctionClipUv(clip), bracket, kRgb);
}

// `dither` in [−0.5, 0.5), the march's jitter, turns the 8-bit steps into noise, not bands.
fn extinctionPack(taus: array<f32, EXTINCTION_SLICE_COUNT>, column: f32, dither: f32) -> vec4u {
  var words = vec4u(0u);
  for (var slice = 0u; slice < EXTINCTION_SLICE_COUNT; slice++) {
    let code = extinctionEncode(taus[slice], EXTINCTION_TAU_MAX_SLICE, 255.0, dither);
    words[slice / 4u] = words[slice / 4u] | (code << ((slice % 4u) * 8u));
  }
  let columnCode = extinctionEncode(column, EXTINCTION_TAU_MAX_COLUMN, 65535.0, 0.0);
  words.w = words.w | (columnCode << 16u);
  return words;
}
