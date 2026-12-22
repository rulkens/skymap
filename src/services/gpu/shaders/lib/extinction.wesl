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

// τ is monotone in distance, so linear between edges is sound: 0 at the eye, the full column
// past the last edge. The edges are geometric, so one log finds the bracket.
fn extinctionTauAt(texel: vec4u, eyeDistPc: f32) -> f32 {
  let last = EXTINCTION_SLICE_COUNT - 1u;
  let firstEdge = EXTINCTION_SLICE_EDGES_PC[0];
  if (eyeDistPc >= EXTINCTION_SLICE_EDGES_PC[last]) {
    return extinctionTauColumn(texel);
  }
  if (eyeDistPc < firstEdge) {
    return extinctionTauSlice(texel, 0u) * max(eyeDistPc, 0.0) / firstEdge;
  }
  let logStep = log(EXTINCTION_SLICE_EDGES_PC[1] / firstEdge);
  let slice = min(u32(log(eyeDistPc / firstEdge) / logStep), last - 1u);
  let nearEdge = EXTINCTION_SLICE_EDGES_PC[slice];
  let farEdge = EXTINCTION_SLICE_EDGES_PC[slice + 1u];
  let blend = clamp((eyeDistPc - nearEdge) / (farEdge - nearEdge), 0.0, 1.0);
  return mix(extinctionTauSlice(texel, slice), extinctionTauSlice(texel, slice + 1u), blend);
}

fn extinctionT(tau: f32, kRgb: vec3f) -> vec3f {
  return exp(-tau * kRgb);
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
