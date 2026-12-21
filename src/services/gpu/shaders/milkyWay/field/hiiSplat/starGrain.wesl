// hiiSplat/starGrain.wesl — the YOUNG STARS point grain: three octaves of the
// baked point volume (render/jobs/bakeStarGrain.ts), each read at the mip level its
// screen footprint asks for.

import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::warpNoiseTex;
import package::milkyWay::field::io::warpNoiseSmp;
import package::milkyWay::field::io::starGrainTex;
import package::milkyWay::field::io::starGrainSmp;

// One full wrap of the baked volume, sized so several of its 32 lattice cells
// cross one splat's sigma: several grains per splat, not one grain spanning several.
const STAR_GRAIN_TILE_UNITS: f32 = 0.64;
const STAR_GRAIN_OCTAVE1_DIV: f32 = 4.0;
const STAR_GRAIN_OCTAVE2_DIV: f32 = 16.0;

// Domain-warp period (world units) of the shift applied before all three octave
// taps, so a long chain does not repeat the same constellation every tile.
// 0.64 x (2 + phi), NOT a round multiple: the pattern repeats at the LCM of warp
// and tile periods, and a golden-ratio multiple is worst-approximable by small
// fractions, so the tile phases never lock. Merely "non-integer" is not enough.
const STAR_GRAIN_WARP_SCALE: f32 = 0.64 * 3.6180339887;
// Warp displacement amplitude: uniforms.perf.y (render.starGrainWarpAmp, world
// units): large enough to break the repeat, small enough to stay under one tile
// (shredding starts ~1x).

// The baked point's sigma as a fraction of the tile: starGrainBake.wesl's
// POINT_SIGMA_CELLS = 0.28 over CELLS = 32. An octave counts as resolved away
// once the point's visible extent, uniforms.dustDetail.w of these sigmas
// (render.starGrainFeatureScale), is under two target pixels.
const STAR_GRAIN_POINT_SIGMA_FRAC: f32 = 0.28 / 32.0;

// Log blend from the widest footprint axis (0) toward the narrowest (1), so a
// grazing view keeps the grain sharp. Owner-tuned with feature scale 6 / 24.
const STAR_GRAIN_FOOTPRINT_ANISO: f32 = 0.4;

// How far the grain's sample point moves per target pixel, world units. Depth
// times the pixel angle is not it: a thin splat seen at a grazing angle lands
// neighbouring pixels many texels apart. Takes screen-space derivatives, so
// call it in uniform control flow, above a fragment's first early return.
fn starGrainFootprint(samplePoint: vec3<f32>) -> f32 {
  let dxLen = length(dpdx(samplePoint));
  let dyLen = length(dpdy(samplePoint));
  let widest = max(dxLen, dyLen);
  return exp2(mix(log2(max(widest, 1e-9)), log2(max(min(dxLen, dyLen), 1e-9)), STAR_GRAIN_FOOTPRINT_ANISO));
}

// One tap of the baked volume (contrast and mean-1 gain are in the bake). The
// half-tile offset keeps a finer octave from resampling its coarser sibling.
//
// The mip level matches the footprint until one level short of 'resolvedLevel',
// then climbs to the top texel, the volume's mean, 1. An octave shrinking under
// the pixel blurs into the mean instead of aliasing into sparks, and
// neighbouring pixels read neighbouring texels: this term's cost was cache
// misses, not arithmetic.
fn starGrainOctave(worldPos: vec3<f32>, tileUnits: f32, offset: vec3<f32>, footprintLevel: f32, resolvedLevel: f32) -> f32 {
  let topLevel = f32(textureNumLevels(starGrainTex) - 1u);
  let level = footprintLevel + max(footprintLevel - resolvedLevel + 1.0, 0.0) * max(topLevel - resolvedLevel, 0.0);
  return textureSampleLevel(starGrainTex, starGrainSmp, worldPos / tileUnits + offset, level).x;
}

// hiiNoise.wesl's counterpart for the YOUNG STARS branch. Two finer octaves
// (tileUnits/4, /16) multiply onto the base tap so zooming in resolves smaller
// points; an octave at or past its resolved level is 1 and skips its fetch.
// 'footprint' is starGrainFootprint of 'worldPos'.
//
// pWarped displaces the lookup ONCE, shared by all three octaves (warping
// each independently would drift them apart and break the half-tile
// decorrelation between them). Samples warpNoiseTex's own baked volume
// (warpNoiseBake.wesl) as a vec3 displacement — its own bake, not a reuse
// of dustNoiseTex, because the '- 0.5' recentring below is only honest if
// each band's true mean IS 0.5; dustNoiseTex's ridged bands measure closer
// to 0.70 (a folded field's mode sits near its ceiling, not its midpoint),
// which would make this a net directional shift, not symmetric jitter. Built
// from the UNSCALED worldPos so the Texture-scale slider zooms the grain
// without re-randomizing the shift.
fn starGrainTerm(worldPos: vec3<f32>, footprint: f32, scale: f32) -> f32 {
  let tileUnits0 = STAR_GRAIN_TILE_UNITS / max(scale, 1e-4);
  let tileUnits1 = tileUnits0 / STAR_GRAIN_OCTAVE1_DIV;
  let tileUnits2 = tileUnits0 / STAR_GRAIN_OCTAVE2_DIV;

  // Both in the base octave's mip-0 texels. A feature scale of 0 resolves
  // every octave (grain off); a degenerate ray's zero footprint none.
  let texels = f32(textureDimensions(starGrainTex).x);
  let footprintTexels = footprint * texels / tileUnits0;
  let resolvedTexels = 0.5 * max(uniforms.dustDetail.w, 0.0) * STAR_GRAIN_POINT_SIGMA_FRAC * texels;
  if (footprintTexels >= resolvedTexels) {
    return 1.0;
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

  return term;
}
