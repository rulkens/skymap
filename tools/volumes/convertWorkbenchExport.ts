/**
 * convertWorkbenchExport.ts — turn an MCPM-workbench trace pair into the four f32 `.npy` tiers
 * (`_d1`, `_d2`, `_d4`, `_d8`, each + a polyphy-trace sidecar) that buildVolumePyramid.ts and
 * buildVolumeBricks.ts read (the 2MRS field's input); the TS counterpart of the unused
 * extractPolyphormExport.py, whose tiers have the same shape.
 *
 * CLI: `--stem <path>` the export pair and `--out <prefix>` the tier prefix, both relative to
 * data/raw/mcpm-workbench/. The grid is zero-padded (centred) to the crop rule's 96 x 96 x 8
 * so the whole grid is the dataBox; the printed table is what the field row in
 * volumePyramidFields.ts needs.
 */

import {
  closeSync,
  existsSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type { TraceSidecarFile } from '../../packages/shared/src/@types/data/volume/TraceSidecarFile';
import type { Vec3 } from '../../packages/shared/src/@types/math/Vec3';
import { readNpyHeader } from '../parsers/readNpyHeader';
import { parsePolyphyTraceSidecar } from '../parsers/polyphyTraceSidecar';
import { rawDataPath } from '../utils/io/rawDataRegistry';
import { assertWorkbenchProvenance } from './promoteWorkbenchExport';
import { blockMean2 } from './utils/blockMean2';
import { buildTierSidecar } from './utils/buildTierSidecar';
import { padSlabInto } from './utils/padSlabInto';
import { planWorkbenchPad } from './utils/planWorkbenchPad';
import { readNpySlab } from './utils/readNpySlab';
import { writeNpyF32 } from './utils/writeNpyF32';

const SLAB_BYTES = 2 ** 27;
const FACTORS = [1, 2, 4, 8];

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

function convert(stem: string, outPrefix: string): void {
  const dir = rawDataPath('mcpm-workbench.dir');
  const npyPath = join(dir, `${stem}.npy`);
  const sidecarPath = join(dir, `${stem}.json`);
  if (!existsSync(npyPath) || !existsSync(sidecarPath)) {
    throw new Error(`convertWorkbenchExport: expected ${stem}.npy + ${stem}.json under ${dir}`);
  }
  const sidecarText = readFileSync(sidecarPath, 'utf8');
  assertWorkbenchProvenance(sidecarText);
  const sidecar = parsePolyphyTraceSidecar(sidecarText);
  const rotation = (JSON.parse(sidecarText) as TraceSidecarFile).rotation;
  if (sidecar.voxelOrder !== 'c-order') {
    throw new Error(`voxel_order is ${sidecar.voxelOrder}, expected c-order`);
  }
  if (rotation === undefined || rotation.join() !== '0,0,0,1') {
    throw new Error(`rotation is ${JSON.stringify(rotation)}; only the zero rotation [0,0,0,1]`);
  }
  const [vx, vy, vz] = sidecar.voxelSizeMpc;
  if (vx !== vy || vx !== vz) throw new Error(`voxel ${sidecar.voxelSizeMpc.join('x')} not cubic`);

  const fd = openSync(npyPath, 'r');
  const head = new Uint8Array(4096);
  readSync(fd, head, 0, head.length, 0);
  const header = readNpyHeader(head);
  if (header.shape.join() !== sidecar.dims.join()) {
    throw new Error(
      `npy shape ${header.shape.join('x')} != sidecar dims ${sidecar.dims.join('x')}`,
    );
  }

  const plan = planWorkbenchPad(sidecar.dims, sidecar.originMpc, vx);
  const [px, py, pz] = plan.paddedDims;
  let current: Float32Array = new Float32Array(px * py * pz);
  let dims: Vec3 = plan.paddedDims;
  const rowBytes = sidecar.dims[1] * sidecar.dims[2] * (header.dtype === '<f4' ? 4 : 2);
  const rowsPerRead = Math.max(1, Math.floor(SLAB_BYTES / rowBytes));
  let nonFinite = 0;
  try {
    for (let x0 = 0; x0 < sidecar.dims[0]; x0 += rowsPerRead) {
      const slab = readNpySlab(fd, header, x0, Math.min(rowsPerRead, sidecar.dims[0] - x0));
      for (const v of slab) if (!Number.isFinite(v)) nonFinite++;
      padSlabInto(current, plan.paddedDims, slab, sidecar.dims, plan.lowPad, x0);
    }
  } finally {
    closeSync(fd);
  }
  if (nonFinite > 0) {
    throw new Error(
      `${nonFinite} non-finite voxel(s) in the trace (f16 overflow?); refusing to bake`,
    );
  }

  let peak = -Infinity;
  let min = Infinity;
  let nonZero = 0;
  for (const v of current) {
    if (v > peak) peak = v;
    if (v < min) min = v;
    if (v !== 0) nonZero++;
  }

  const rows: string[] = [];
  for (const factor of FACTORS) {
    if (factor > 1) {
      const next = blockMean2(current, dims);
      current = next.data;
      dims = next.dims;
    }
    const base = join(dir, `${outPrefix}_d${factor}`);
    const bytes = writeNpyF32(`${base}.npy`, current, dims);
    writeFileSync(
      `${base}.json`,
      buildTierSidecar(sidecar, {
        dims,
        originMpc: plan.originMpc,
        factor,
        inputDims: sidecar.dims,
        lowPad: plan.lowPad,
      }),
    );
    rows.push(
      `  d${factor}: ${dims.join(' x ')}  ${(statSync(`${base}.npy`).size / 2 ** 20).toFixed(1)} MiB (${bytes} B)`,
    );
  }

  console.log(
    `padded grid  ${plan.paddedDims.join(' x ')}  (input ${sidecar.dims.join(' x ')}, low pad ${plan.lowPad.join(', ')})`,
  );
  console.log(`origin_mpc   ${JSON.stringify(plan.originMpc)}`);
  console.log(`voxel        ${vx} Mpc`);
  console.log(`native peak  ${peak}  (min ${min}, ${nonZero} non-zero voxels)`);
  console.log(rows.join('\n'));
}

const stem = arg('--stem');
const out = arg('--out');
if (!stem || !out) {
  console.error('usage: tsx tools/volumes/convertWorkbenchExport.ts --stem <path> --out <prefix>');
  process.exit(1);
}
try {
  convert(stem, out);
} catch (err) {
  console.error(`convertWorkbenchExport: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
}
