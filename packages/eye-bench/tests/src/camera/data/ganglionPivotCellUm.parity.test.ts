/** The camera's pivot is measured on the local-only chain bake: a rebake that reshapes the envelope,
 * the nucleolus or the mitochondria must re-run the pivot search and move the copy. Skipped in a
 * checkout without the bake, as CI is. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { siteEyeFrame } from '../../../../../../src/services/engine/camera/arms/utils/siteEyeFrame';
import { EYE_FOVEA_PIT } from '../../../../../../src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import { GANGLION_PIVOT_CELL_UM } from '../../../../src/camera/data/ganglionPivotCellUm.constant';
import { EYE_FROM_CELL } from '../../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { parseCellGlb } from '../../../../../../src/layers/retinalCells/chain/load/parseCellGlb';

const GLB = join(process.cwd(), 'public/data/eye/cells/ganglion-chain.glb');
const P = GANGLION_PIVOT_CELL_UM;
const sub = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Readonly<Vec3>, b: Readonly<Vec3>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: Vec3): Vec3 => v.map((x) => x / Math.hypot(...v)) as Vec3;
const vertex = (positions: Float32Array, k: number): Vec3 => [
  positions[3 * k]!,
  positions[3 * k + 1]!,
  positions[3 * k + 2]!,
];

/** The nearest hit of the ray from the cell origin along `d` on a mesh (Möller–Trumbore). */
function rayHitUm(positions: Float32Array, indices: Uint32Array, d: Vec3): number {
  let best = Infinity;
  for (let f = 0; f < indices.length; f += 3) {
    const a = vertex(positions, indices[f]!);
    const [e1, e2] = [
      sub(vertex(positions, indices[f + 1]!), a),
      sub(vertex(positions, indices[f + 2]!), a),
    ];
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

/** The camera's way from the pivot at `headingDeg`, `elevationDeg` (sitePoseToBodyArm), cell frame. */
function wayOutCell(headingDeg: number, elevationDeg: number): Vec3 {
  const { east, north, localUp } = siteEyeFrame(EYE_FOVEA_PIT.inward);
  const [h, e] = [(headingDeg * Math.PI) / 180, (elevationDeg * Math.PI) / 180];
  const eye = [0, 1, 2].map(
    (i) =>
      Math.cos(e) * (Math.cos(h) * north[i]! + Math.sin(h) * east[i]!) + Math.sin(e) * localUp[i]!,
  ) as Vec3;
  // The map's rotation, transposed, carries an eye direction into the cell frame.
  return unit(
    [0, 1, 2].map((j) =>
      dot([EYE_FROM_CELL[0][j]!, EYE_FROM_CELL[1][j]!, EYE_FROM_CELL[2][j]!], eye),
    ) as Vec3,
  );
}

/** How near a mesh vertex comes to the sight line from the pivot out to the 30 µm the wheel starts from. */
function sightLineClearUm(positions: Float32Array, d: Vec3): number {
  let best = Infinity;
  for (let k = 0; k < positions.length / 3; k++) {
    const r = sub(vertex(positions, k), P);
    const t = Math.min(30, Math.max(0, dot(r, d)));
    best = Math.min(best, Math.hypot(r[0] - t * d[0], r[1] - t * d[1], r[2] - t * d[2]));
  }
  return best;
}

it.skipIf(!existsSync(GLB))(
  'sits a fifth of the way in from the envelope, clear of the nucleolus and of every organelle on the way in (skipped: public/data/eye/cells/ is not in this checkout)',
  () => {
    const bytes = readFileSync(GLB);
    const parts = parseCellGlb(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      [
        { id: 'nucleus', node: 'ganglionNucleus' },
        { id: 'nucleolus', node: 'ganglionNucleolus' },
        { id: 'mito', node: 'ganglionMitochondria' },
        { id: 'dense', node: 'ganglionDenseBodies' },
      ],
    );
    const { nucleus, nucleolus, mito, dense } = parts;
    const envelopeUm = rayHitUm(nucleus!.positions, nucleus!.indices, unit([...P]));
    expect(Math.abs(Math.hypot(...P) - 0.8 * envelopeUm)).toBeLessThan(1e-3);
    let nucleolusUm = Infinity;
    for (let k = 0; k < nucleolus!.positions.length / 3; k++) {
      nucleolusUm = Math.min(nucleolusUm, Math.hypot(...sub(vertex(nucleolus!.positions, k), P)));
    }
    expect(nucleolusUm).toBeGreaterThan(1.5);
    // The arrival straight down the site's up, and the orbit's 60° at the default heading. The
    // chain's cell body is packed with mitochondria: the search cleared no point by the 1 µm it aims
    // for and took the widest sight line instead (bake/pivot.json, `belowTarget`), which the owner
    // accepted. It measures 0.23 µm down the site's up and 0.57 µm at elev 60; the dense bodies,
    // far fewer, keep their micron.
    for (const d of [wayOutCell(180, 90), wayOutCell(180, 60)]) {
      expect(sightLineClearUm(mito!.positions, d)).toBeGreaterThan(0.2);
      expect(sightLineClearUm(dense!.positions, d)).toBeGreaterThan(1);
    }
  },
);
