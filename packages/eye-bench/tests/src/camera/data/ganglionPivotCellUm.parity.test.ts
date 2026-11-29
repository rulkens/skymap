/** The camera's pivot is measured on the local-only chain bake's nucleus: a rebake that reshapes the
 * envelope or the nucleolus must move the copy. Skipped in a checkout without the bake, as CI is. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { EYE_FOVEA_PIT } from '../../../../../../src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import { GANGLION_PIVOT_CELL_UM } from '../../../../src/camera/data/ganglionPivotCellUm.constant';
import { EYE_FROM_CELL } from '../../../../src/cell/data/eyeFromCell.constant';
import { parseCellGlb } from '../../../../src/cell/load/parseCellGlb';

const GLB = join(process.cwd(), 'public/data/eye/cells/ganglion-chain.glb');
const sub = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Readonly<Vec3>, b: Readonly<Vec3>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The nearest hit of the ray from the cell origin along `d` on a mesh (Möller–Trumbore). */
function rayHitUm(positions: Float32Array, indices: Uint32Array, d: Vec3): number {
  const at = (k: number): Vec3 => [positions[3 * k]!, positions[3 * k + 1]!, positions[3 * k + 2]!];
  let best = Infinity;
  for (let f = 0; f < indices.length; f += 3) {
    const a = at(indices[f]!);
    const [e1, e2] = [sub(at(indices[f + 1]!), a), sub(at(indices[f + 2]!), a)];
    const p = cross(d, e2);
    const det = dot(e1, p);
    if (Math.abs(det) < 1e-12) continue;
    const s: Vec3 = [-a[0], -a[1], -a[2]];
    const u = dot(s, p) / det;
    const q = cross(s, e1);
    const v = dot(d, q) / det;
    const t = dot(e2, q) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && t > 0) best = Math.min(best, t);
  }
  return best;
}

it.skipIf(!existsSync(GLB))(
  'sits a quarter of the way in from the envelope along the site’s up, clear of the nucleolus',
  () => {
    const bytes = readFileSync(GLB);
    const { nucleus, nucleolus } = parseCellGlb(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      [
        { id: 'nucleus', node: 'ganglionNucleus' },
        { id: 'nucleolus', node: 'ganglionNucleolus' },
      ],
    );
    // The pit's inward normal carried back into the cell frame by the map's rotation.
    const raw = [0, 1, 2].map((j) =>
      dot([EYE_FROM_CELL[0][j]!, EYE_FROM_CELL[1][j]!, EYE_FROM_CELL[2][j]!], EYE_FOVEA_PIT.inward),
    ) as Vec3;
    const up = raw.map((x) => x / Math.hypot(...raw)) as Vec3;
    const envelopeUm = rayHitUm(nucleus!.positions, nucleus!.indices, up);
    const expected = up.map((x) => 0.75 * envelopeUm * x) as Vec3;
    expect(Math.hypot(...sub(GANGLION_PIVOT_CELL_UM, expected))).toBeLessThan(1e-3);
    let nucleolusUm = Infinity;
    for (let k = 0; k < nucleolus!.positions.length; k += 3) {
      const v: Vec3 = [
        nucleolus!.positions[k]!,
        nucleolus!.positions[k + 1]!,
        nucleolus!.positions[k + 2]!,
      ];
      nucleolusUm = Math.min(nucleolusUm, Math.hypot(...sub(v, GANGLION_PIVOT_CELL_UM)));
    }
    expect(nucleolusUm).toBeGreaterThan(1.5);
  },
);
