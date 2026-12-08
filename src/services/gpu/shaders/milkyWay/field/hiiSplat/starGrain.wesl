// hiiSplat/starGrain.wesl — the YOUNG STARS chain's own point-grain
// texture: three octaves of a baked scattered-point volume
// (createStarGrainVolume.ts), each read at the mip level its screen
// footprint asks for, giving an association splat many independent
// unresolved stars rather than the shared ridged ISM texture hiiNoise.wesl
// gives shells/DIG.

import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::warpNoiseTex;
import package::milkyWay::field::io::warpNoiseSmp;
import package::milkyWay::field::io::starGrainTex;
import package::milkyWay::field::io::starGrainSmp;

// One full wrap of starGrainBake.wesl's baked volume, sized so several of
// its 32 lattice cells cross one YOUNG STARS splat's own sigma — several
// independent grains per splat, not one grain spanning several. Fixed, not
// tunable: unlike dustNoise.x this volume has no matching live parameter.
const STAR_GRAIN_TILE_UNITS: f32 = 0.64;
// Zoom-revealed octaves sample the SAME volume at 4x/16x the base tiling
// frequency — far enough apart that each reads as its own point generation.
const STAR_GRAIN_OCTAVE1_DIV: f32 = 4.0;
const STAR_GRAIN_OCTAVE2_DIV: f32 = 16.0;

// Domain-warp period (world units) of the low-frequency shift applied
// before all three octave taps — fixes a long chain visibly repeating the
// same constellation every STAR_GRAIN_TILE_UNITS. 0.64 x (2 + phi), NOT a
// round multiple: the composite pattern repeats at the LCM of warp and tile
// periods, and the old 2.24 = 7/2 tiles cycled just 7 distinct warped
// constellations (and integer-locked the /4 and /16 octaves at 14x/56x).
// A golden-ratio multiple is worst-approximable by small fractions, so the
// tile phases equidistribute and never cycle — merely "non-integer" is not
// enough, commensurate ratios with small denominators still lock.
const STAR_GRAIN_WARP_SCALE: f32 = 0.64 * 3.6180339887;
// Warp displacement amplitude — uniforms.perf.y (render.starGrainWarpAmp, world
// units, io.wesl's own doc): large enough to break the repeat, small enough
// to stay under one tile (shredding starts ~1x). Live, not const, since an
// A/B against warp-off (which brought the tile repeat straight back) showed
// warp has to stay on, but the amplitude itself is a look call.

// The baked POINT's sigma as a fraction of the tile: starGrainBake.wesl's
// POINT_SIGMA_CELLS = 0.28 cell-widths over CELLS = 32, an order of magnitude
// under the tile. An octave counts as resolved away once the point's visible
// extent, uniforms.dustDetail.w of these sigmas (render.starGrainFeatureScale,
// the user's own live calibration), is under two target pixels.
const STAR_GRAIN_POINT_SIGMA_FRAC: f32 = 0.28 / 32.0;

// starGrainFootprint — how far the grain's sample point moves per target
// pixel, world units. Depth times the pixel angle is not it: a thin splat
// seen at a grazing angle lands neighbouring pixels many texels apart.
// Takes screen-space derivatives, so call it in uniform control flow, above
// a fragment's first early return.
fn starGrainFootprint(samplePoint: vec3<f32>) -> f32 {
  let dxLen = length(dpdx(samplePoint));
  let dyLen = length(dpdy(samplePoint));
  let widest = max(dxLen, dyLen);
  // TEMPORARY (starGrainFootprintAniso, uniforms.dustSlices.w): log-space blend
  // from the widest axis (0) to the narrowest (1).
  let aniso = uniforms.dustSlices.w;
  if (aniso <= 0.0) {
    return widest;
  }
  return exp2(mix(log2(max(widest, 1e-9)), log2(max(min(dxLen, dyLen), 1e-9)), aniso));
}

// starGrainOctave — one tap of the baked volume, a fetch and nothing else:
// the contrast and the mean-1 gain are in the bake. Half-tile-offset (per
// dustMap.wesl's S4 breakup precedent) so a finer octave doesn't just
// resample its coarser sibling enlarged.
//
// The mip level is the one whose texels match the footprint, until one level
// short of 'resolvedLevel'; over that last level it climbs to the chain's
// top, one texel holding the volume's mean, 1. An octave shrinking under the
// pixel therefore blurs into the mean instead of aliasing into sparks (the
// firefly fix, at any target divisor), and neighbouring pixels read
// neighbouring texels: this term's measured cost was cache misses, not
// arithmetic.
fn starGrainOctave(worldPos: vec3<f32>, tileUnits: f32, offset: vec3<f32>, footprintLevel: f32, resolvedLevel: f32) -> f32 {
  let topLevel = f32(textureNumLevels(starGrainTex) - 1u);
  let level = footprintLevel + max(footprintLevel - resolvedLevel + 1.0, 0.0) * max(topLevel - resolvedLevel, 0.0);
  return textureSampleLevel(starGrainTex, starGrainSmp, worldPos / tileUnits + offset, level).x;
}

// starGrainTerm — hiiNoise.wesl's counterpart for the YOUNG STARS branch:
// samples the scattered, uncorrelated point-grain volume instead of the
// shared ridged fbm. Two finer octaves (tileUnits/4, /16) layer on the base
// tap so zooming in resolves smaller points instead of the base grain
// enlarging into a blob — all three mean-1 multiplicative. An octave at or
// past its resolved level is 1 and skips its fetch; 'footprint' is
// starGrainFootprint of 'worldPos'.
//
// pWarped displaces the lookup ONCE, shared by all three octaves (warping
// each independently would drift them apart and break the half-tile
// decorrelation between them). Samples warpNoiseTex's own baked volume
// (warpNoiseBake.wesl) as a vec3 displacement — its own bake, not a reuse
// of dustNoiseTex, because the '- 0.5' recentring below is only honest if
// each band's true mean IS 0.5; dustNoiseTex's ridged bands measure closer
// to 0.70 (a folded field's mode sits near its ceiling, not its midpoint),
// which made this a net directional shift, not symmetric jitter, before
// warpNoiseBake.wesl's own centerFold fixed it at the source. Built from
// the UNSCALED worldPos so the Texture-scale slider zooms the grain without
// re-randomizing the shift.
fn starGrainTerm(worldPos: vec3<f32>, footprint: f32, scale: f32) -> f32 {
  let tileUnits0 = STAR_GRAIN_TILE_UNITS / max(scale, 1e-4);
  let tileUnits1 = tileUnits0 / STAR_GRAIN_OCTAVE1_DIV;
  let tileUnits2 = tileUnits0 / STAR_GRAIN_OCTAVE2_DIV;

  // Both in the base octave's mip-0 texels. A feature scale of 0 resolves
  // every octave (grain off); a degenerate ray's zero footprint none.
  let texels = f32(textureDimensions(starGrainTex).x);
  // TEMPORARY: starGrainLodBias (uniforms.dustExtinction.w) in mip levels, and
  // starGrainMean (uniforms.perf.x) scaling the whole term, resolved included.
  let footprintTexels = footprint * texels / tileUnits0 * exp2(uniforms.dustExtinction.w);
  let grainMean = uniforms.perf.x;
  let resolvedTexels = 0.5 * max(uniforms.dustDetail.w, 0.0) * STAR_GRAIN_POINT_SIGMA_FRAC * texels;
  if (footprintTexels >= resolvedTexels) {
    return grainMean;
  }
  let resolvedLevel = log2(resolvedTexels);
  let level0 = log2(max(footprintTexels, 1e-9));
  let level1 = level0 + log2(STAR_GRAIN_OCTAVE1_DIV);
  let level2 = level0 + log2(STAR_GRAIN_OCTAVE2_DIV);

  let warpN = textureSampleLevel(warpNoiseTex, warpNoiseSmp, worldPos / STAR_GRAIN_WARP_SCALE, 0.0).xyz;
  let pWarped = worldPos + uniforms.perf.y * (warpN - vec3<f32>(0.5));

  var term = starGrainOctave(pWarped, tileUnits0, vec3<f32>(0.0), level0, resolvedLevel);
  if (level1 < resolvedLevel) {
    term = term * starGrainOctave(pWarped, tileUnits1, vec3<f32>(0.5), level1, resolvedLevel);
  }
  if (level2 < resolvedLevel) {
    term = term * starGrainOctave(pWarped, tileUnits2, vec3<f32>(0.5), level2, resolvedLevel);
  }

  return term * grainMean;
}
