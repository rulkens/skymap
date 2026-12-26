// milkyWay/field/starGrainBake.wesl — bakes the 128^3 star-grain point field;
// starGrainMips.wesl turns it into the mean-1 mip chain that
// hiiSplat/starGrain.wesl samples.
//
// Not dustNoiseBake.wesl's ridged fbm: that lattice is spatially CORRELATED,
// right for continuous ISM, wrong for stars. Each cell of a jittered lattice
// owns one point with an independent position and a heavy-tailed brightness.
//
// Log-normal amplitude exp(mu + sigma*z), z Box-Muller off the same cell's hash
// as its position (disjoint salts, so position and brightness don't covary).
//
// TILEABLE: the hash keys off the cell wrapped modulo CELLS, while the distance
// is evaluated in the unwrapped local frame, so a point near one face still
// lights texels just past the seam.

import package::lib::util::integerHash3;
import package::lib::math::TAU;
import package::lib::math::saturate;

@group(0) @binding(0) var dst: texture_storage_3d<r32float, write>;
struct StarGrainBakeParams {
  // The grain contrast exponent (GalaxyHiiShellsTuning.textureContrast). Applied
  // before the mips, so every level is the mean of the SHAPED field; pow of an
  // averaged level would not be.
  contrast: f32,
  _pad0: f32,
  _pad1: f32,
  _pad2: f32,
}

@group(0) @binding(1) var<uniform> bakeParams: StarGrainBakeParams;

/** Lattice cells per axis, one point per cell. */
const CELLS: u32 = 32u;
/** Point sigma as a fraction of a cell: small enough that points stay discrete (spacing-to-sigma ~3.6), large enough (~1.1 texels at 4 texels/cell) that the trilinear sampler resolves a soft blob, not one hard texel. */
const POINT_SIGMA_CELLS: f32 = 0.28;
/** mu/sigma of the UNDERLYING normal, not the amplitude: most draws stay under ~0.4 and about one cell in twenty clears 1 (clipped by saturate() below). Eyeballed. */
const LOGNORMAL_MU: f32 = -1.4;
const LOGNORMAL_SIGMA: f32 = 0.9;

/** One hash draw for 'cell'; the salt keeps position and amplitude draws apart. */
fn cellHash(cell: vec3<i32>, salt: i32) -> f32 {
  return integerHash3(cell + vec3<i32>(salt, salt * 7, salt * 13));
}

fn cellAmplitude(cell: vec3<i32>) -> f32 {
  let uniformDraw1 = max(cellHash(cell, 404), 1e-6);
  let uniformDraw2 = cellHash(cell, 505);
  let normalDraw = sqrt(-2.0 * log(uniformDraw1)) * cos(TAU * uniformDraw2);
  return exp(LOGNORMAL_MU + LOGNORMAL_SIGMA * normalDraw);
}

@compute @workgroup_size(4, 4, 4)
fn cs(@builtin(global_invocation_id) gid: vec3<u32>) {
  let dims = textureDimensions(dst);
  if (any(gid >= dims)) {
    return;
  }
  let uv = (vec3<f32>(gid) + 0.5) / vec3<f32>(dims);
  let latticePos = uv * f32(CELLS);
  let cellsI = i32(CELLS);
  let ownCell = vec3<i32>(floor(latticePos));

  var value = 0.0;
  for (var neighbourZ = -1; neighbourZ <= 1; neighbourZ++) {
    for (var neighbourY = -1; neighbourY <= 1; neighbourY++) {
      for (var neighbourX = -1; neighbourX <= 1; neighbourX++) {
        let offset = vec3<i32>(neighbourX, neighbourY, neighbourZ);
        // The hash key wraps; the point's position stays unwrapped so distance is right across a seam.
        let wrapped = (ownCell + offset + vec3<i32>(cellsI)) % vec3<i32>(cellsI);
        let jitter = vec3<f32>(cellHash(wrapped, 101), cellHash(wrapped, 202), cellHash(wrapped, 303));
        let pointPos = vec3<f32>(ownCell + offset) + jitter;
        let toPoint = latticePos - pointPos;
        let falloff = exp(-0.5 * dot(toPoint, toPoint) / (POINT_SIGMA_CELLS * POINT_SIGMA_CELLS));
        value = max(value, cellAmplitude(wrapped) * falloff);
      }
    }
  }
  textureStore(dst, vec3<i32>(gid), vec4<f32>(pow(saturate(value), max(bakeParams.contrast, 1e-4))));
}
