/**
 * The chromatin's items are nm inside a µm cell inside a mm eye. An f32 holding the eye's 23 mm
 * steps by about 2 nm, a nucleosome's sixth; writeChromatinTile folds each tile's place into its
 * clip matrix in f64 so the shader only ever multiplies an item's own few hundred nm. This puts a
 * bead 0.4 µm from the camera in the eye and measures where it lands on screen, in nm at the bead,
 * against the f64 answer: the tile path, the shader's f32 arithmetic emulated op by op, and the
 * path that would send the bead's eye-mm place through the eye's f32 view.
 */
import { mat4d } from 'wgpu-matrix';
import { expect, it } from 'vitest';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { NucleusMask } from '../../../../../src/layers/retinalCells/chromatin/@types/NucleusMask';
import { EYE_FROM_CELL } from '../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { affineColumnMajor } from '../../../../../src/layers/retinalCells/chain/utils/affineColumnMajor';
import {
  CHROMATIN_TILE_BYTES,
  CLIP_FROM_TILE_FLOATS,
} from '../../../../../src/layers/retinalCells/chromatin/data/chromatinUniforms.constants';
import { properCubeRotations } from '../../../../../src/layers/retinalCells/chromatin/utils/properCubeRotations';
import { writeChromatinTile } from '../../../../../src/layers/retinalCells/chromatin/utils/writeChromatinTile';

const f = Math.fround;
const FOV_Y = (30 * Math.PI) / 180;
const ASPECT = 16 / 9;
const MASK: NucleusMask = {
  originUm: [-6, -6, -6],
  voxelUm: 0.1,
  dims: [120, 120, 130],
  data: new Uint8Array(1),
};
const CENTRE: Vec3 = [1.5, -2.5, 0.5];
const LOCAL_NM = [123.4, -56.7, 289.1];
const TURN = properCubeRotations()[7]!;
// From the bead to the camera, unit, off every axis (a camera level with the bead in an axis rounds
// as the bead does there, which would hide the error).
const SIGHT = [0.48, 0.6, 0.64];

/** `m · (p, 1)` as the GPU does it: f32 operands, each product and sum rounded. */
const clipF32 = (m: ArrayLike<number>, p: readonly number[]): number[] =>
  [0, 1, 2, 3].map((r) =>
    f(f(f(f(m[r]! * f(p[0]!)) + f(m[4 + r]! * f(p[1]!))) + f(m[8 + r]! * f(p[2]!))) + m[12 + r]!),
  );
const clipF64 = (m: ArrayLike<number>, p: readonly number[]): number[] =>
  [0, 1, 2, 3].map((r) => m[r]! * p[0]! + m[4 + r]! * p[1]! + m[8 + r]! * p[2]! + m[12 + r]!);
/** Screen offset between two clip points, nm at the bead (`range` mm away). */
const offsetNm = (a: number[], b: number[], rangeMm: number): number => {
  const halfHeight = rangeMm * Math.tan(FOV_Y / 2) * 1e6;
  const dx = (a[0]! / a[3]! - b[0]! / b[3]!) * halfHeight * ASPECT;
  const dy = (a[1]! / a[3]! - b[1]! / b[3]!) * halfHeight;
  return Math.hypot(dx, dy);
};

it('places beads 0.4 µm from the camera in the eye within a hundredth of a nm', () => {
  const eyeFromCell = affineColumnMajor(EYE_FROM_CELL);
  const rangeMm = 0.0004;
  let tileWorst = 0;
  let eyeMmWorst = 0;
  for (let i = 0; i < 64; i++) {
    const local = LOCAL_NM.map((v, a) => v + ((i * [7.31, 3.17, 5.03][a]!) % 9) * 41.7 - 180);
    const cellOfBead = [0, 1, 2].map(
      (row) =>
        CENTRE[row]! +
        (TURN[3 * row]! * local[0]! +
          TURN[3 * row + 1]! * local[1]! +
          TURN[3 * row + 2]! * local[2]!) /
          1000,
    );
    const beadMm = clipF64(eyeFromCell, cellOfBead).slice(0, 3);
    const cameraMm = beadMm.map((v, a) => v + rangeMm * SIGHT[a]!);
    const view = mat4d.lookAt(cameraMm, beadMm, [0, 0, 1]);
    const viewProj = mat4d.multiply(mat4d.perspective(FOV_Y, ASPECT, 1e-5, 1), view);
    const clipFromCell64 = mat4d.multiply(viewProj, eyeFromCell);
    // The cell's clip matrix the renderer gets: folded camera-relative in f64, rounded once.
    const clipFromCell = Float32Array.from(clipFromCell64);
    const tile = new Float32Array(CHROMATIN_TILE_BYTES / 4);
    writeChromatinTile(tile, 0, clipFromCell, eyeFromCell, MASK, CENTRE, TURN, CENTRE, [0]);
    const clipFromTile = tile.subarray(CLIP_FROM_TILE_FLOATS, CLIP_FROM_TILE_FLOATS + 16);
    const truth = clipF64(clipFromCell64, cellOfBead);
    tileWorst = Math.max(tileWorst, offsetNm(clipF32(clipFromTile, local), truth, rangeMm));
    const eyeMm = clipF32(Float32Array.from(viewProj), beadMm);
    eyeMmWorst = Math.max(eyeMmWorst, offsetNm(eyeMm, truth, rangeMm));
  }
  expect(tileWorst).toBeLessThan(0.01);
  // The path the tiles avoid lands a sizeable share of a nucleosome off.
  expect(eyeMmWorst).toBeGreaterThan(0.5);
});
