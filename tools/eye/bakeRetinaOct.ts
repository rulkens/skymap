/**
 * bakeRetinaOct — the retina's OCT scan (OCTA-500, from buildRetinaOct.py's derived files) as
 * `eye/retina-oct-layers.r16` (six 304² uint16 boundary depth maps), the flattened, denoised volume as
 * three mips in each volume-pyramid format (`retina-oct.<format>.L<mip>.bin`, headerless blocks,
 * z-slices en face), the two capillary plexuses' flow as `retina-oct-flow.png` (R superficial, G
 * deep, on the volume's x y grid; mips made on the GPU, as for the retina maps) and
 * `eye/retina-oct.json`, which says how to place, decode and un-flatten them.
 * The pit centre comes from the relief bake's sidecar, so the layers land on the relief's pit.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

import type { Vec3 } from '../../packages/shared/src/@types/math/Vec3';
import type { VolumePyramidFormat } from '../../src/@types/data/volume/VolumePyramidFormat';
import { TEXTURE_BYTES_PER_TEXEL } from '../../src/data/gpu/textureBytesPerTexel';
import { VOLUME_PYRAMID_FORMATS } from '../../src/data/volume/volumePyramidFormats';
import type { EyeRetinaOct } from '../../src/layers/eye/globe/@types/retinaOct/EyeRetinaOct';
import type { EyeRetinaOctLevelFile } from '../../src/layers/eye/globe/@types/retinaOct/EyeRetinaOctLevelFile';
import { readNpy } from '../parsers/npyReader';
import { blockAlignedLevel } from '../utils/eye/blockAlignedLevel';
import { encodeOctLayerCodes } from '../utils/eye/encodeOctLayerCodes';
import { encodeRgbaPngLossless } from '../utils/eye/encodeRgbaPngLossless';
import { halveOctVolume } from '../utils/eye/halveOctVolume';
import { padSlicesToBlocks } from '../utils/eye/padSlicesToBlocks';
import { rawDataPath } from '../utils/io/rawDataRegistry';
import { basisuEncodeLevel } from '../volumes/utils/basisuEncodeLevel';
import type { RetinaOctDerived } from './@types/RetinaOctDerived';
import type { RetinaSidecar } from './@types/RetinaSidecar';

// 1/64 row (0.05 um) steps: the smoothed boundaries keep their sub-row depth, 640 rows fit 16 bits.
const CODES_PER_ROW = 64;
const MIPS = 3;
// OCTA-500's 3 x 3 x 2 mm scan, the same scale the relief bake reads it at (retinaRelief.py).
const UM_PER_PX = 3000 / 304;
const UM_PER_ROW = 2000 / 640;
const LAYER_NAMES = ['ILM', 'IPL/INL', 'OPL', 'ONL/IS', 'OS/RPE', 'BM'];

function npy(path: string): { values: Float32Array; shape: number[] } {
  const buf = readFileSync(path);
  const { dtype, shape, values } = readNpy(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  );
  if (!(values instanceof Float32Array)) throw new Error(`${path}: ${dtype}, expected <f4`);
  return { values, shape };
}

function toR8(values: Float32Array): Uint8Array {
  const r8 = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++)
    r8[i] = Math.round(Math.min(255, Math.max(0, values[i]!)));
  return r8;
}

/** Throws when buildRetinaOct.py has not run here: the eye Layer's load needs `retina-oct.json`. */
export async function bakeRetinaOct(): Promise<Record<string, Buffer>> {
  const dir = rawDataPath('eye.retinaOct');
  const derivedPath = join(dir, 'oct-10334.json');
  if (!existsSync(derivedPath)) {
    throw new Error(
      `bakeRetinaOct: no ${derivedPath}. The eye Layer cannot load without eye/retina-oct.json: ` +
        'get OCTA-500 (password-gated by its authors, see data/raw/eye/README.md), then run ' +
        '`python3 -I packages/eye-bench/scripts/buildRetinaOct.py`.',
    );
  }
  const derived = JSON.parse(readFileSync(derivedPath, 'utf8')) as RetinaOctDerived;
  const stem = join(dir, `oct-${derived.subject}`);
  const { pit } = (JSON.parse(readFileSync(rawDataPath('eye.retinaDisc'), 'utf8')) as RetinaSidecar)
    .material.relief;
  if (pit.subject !== derived.subject) {
    throw new Error(`relief pit is subject ${pit.subject}, the OCT is ${derived.subject}`);
  }

  const layers = npy(`${stem}-layers.npy`);
  if (layers.shape.join('x') !== `${LAYER_NAMES.length}x${derived.bscans}x${derived.ascans}`) {
    throw new Error(`layers shape ${layers.shape.join('x')}`);
  }
  const flat = npy(`${stem}-flat.npy`);
  const side = derived.ascans - 2 * derived.crop;
  if (flat.shape.join('x') !== `${derived.depth}x${side}x${side}`) {
    throw new Error(`volume shape ${flat.shape.join('x')}`);
  }

  const out: Record<string, Buffer> = {};
  const codes = encodeOctLayerCodes(layers.values, CODES_PER_ROW);
  out['retina-oct-layers.r16'] = Buffer.from(codes.buffer, codes.byteOffset, codes.byteLength);

  let level = { values: flat.values, dims: [side, side, derived.depth] as Vec3 };
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of flat.values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const levels: EyeRetinaOct['volume']['levels'][number][] = [];
  for (let mip = 0; mip < MIPS; mip++) {
    if (mip > 0) level = halveOctVolume(level.values, level.dims);
    const r8 = toR8(level.values);
    const files = {} as Record<VolumePyramidFormat, EyeRetinaOctLevelFile>;
    for (const { format, gpuFormat, blockEdge } of VOLUME_PYRAMID_FORMATS) {
      const { copyDims, byteLength } = blockAlignedLevel(
        level.dims,
        blockEdge,
        TEXTURE_BYTES_PER_TEXEL[gpuFormat]!,
      );
      const padded = padSlicesToBlocks(r8, level.dims, copyDims);
      const bytes = format === 'r8' ? padded : await basisuEncodeLevel(padded, copyDims, format);
      if (bytes.length !== byteLength) {
        throw new Error(`${format} mip ${mip}: ${bytes.length} B, expected ${byteLength}`);
      }
      const file = `retina-oct.${format}.L${mip}.bin`;
      out[file] = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      files[format] = { file, copyDims, byteLength };
    }
    levels.push({ dims: level.dims, files });
  }

  // The shader reads flow channel c inside band c, the band between boundaries c and c + 1.
  if (derived.flowSlabs.some(([top, bottom], c) => top !== c || bottom !== c + 1)) {
    throw new Error(`flow slabs ${JSON.stringify(derived.flowSlabs)} are not bands 0 and 1`);
  }
  const flow = npy(`${stem}-flow.npy`);
  if (flow.shape.join('x') !== `2x${side}x${side}`) {
    throw new Error(`flow shape ${flow.shape.join('x')}`);
  }
  const shares = toR8(flow.values.map((share) => share * 255));
  const texels = side * side;
  const rgba = Buffer.alloc(texels * 4);
  for (let i = 0; i < texels; i++) {
    rgba[4 * i] = shares[i]!;
    rgba[4 * i + 1] = shares[texels + i]!;
    rgba[4 * i + 3] = 255;
  }
  out['retina-oct-flow.png'] = await encodeRgbaPngLossless(
    await sharp(rgba, { raw: { width: side, height: side, channels: 4 } })
      .png()
      .toBuffer(),
  );

  const sidecar: EyeRetinaOct = {
    subject: derived.subject,
    eye: 'OD',
    source: 'OCTA-500 (Li et al. 2020) 3 mm OCT volume and its GT_Layers labels',
    registration:
      'Another eye than the fundus photo: the scan is not registered to it, its pit (pitCentrePx) is laid on the map fovea, as the retina relief bake lays it.',
    orientation: {
      x: '+x = increasing A-scan index = nasal (right eye)',
      y: '+y = increasing B-scan index; low B-scan = superior (device convention, unverified)',
      depth: '+row = deeper, from the vitreous toward the choroid; row 0 = the scan top',
    },
    umPerPx: UM_PER_PX,
    umPerRow: UM_PER_ROW,
    scanRows: derived.scanRows,
    pitCentrePx: pit.pitCentrePx,
    layers: {
      file: 'retina-oct-layers.r16',
      width: derived.ascans,
      height: derived.bscans,
      names: LAYER_NAMES,
      namesNote:
        'Boundaries ILM to BM, never crossing, Gaussian-smoothed by ' +
        `${derived.boundarySmoothPx} px; ILM, OPL, BM are the dataset's own names, the other three are read from appearance. ` +
        'BM is also the reference the volume was flattened to.',
      codesPerRow: CODES_PER_ROW,
      decode:
        'uint16 LE, layer-major then y (B-scan) then x (A-scan); scan row = code / codesPerRow, depth um = row * umPerRow',
    },
    volume: {
      dims: [side, side, derived.depth],
      originPx: [derived.crop, derived.crop],
      voxelUm: [UM_PER_PX, UM_PER_PX, UM_PER_ROW],
      extentMm: [
        (side * UM_PER_PX) / 1000,
        (side * UM_PER_PX) / 1000,
        (derived.depth * UM_PER_ROW) / 1000,
      ],
      bmFlatRow: derived.bmFlatRow,
      unflatten:
        'voxel (x, y, z) holds scan row BM(x + originPx[0], y + originPx[1]) - bmFlatRow + z, BM = the last layer in rows (fractional, linear in depth); so a scan row r reads z = r - BM + bmFlatRow, and BM lies on z = bmFlatRow',
      value:
        "r8 unorm = the device's 8-bit log-intensity code / 255, denoised; z-slices en face, x fastest",
      valueRange: [Math.round(lo), Math.round(hi)],
      vitreousCode: derived.vitreousCode,
      denoise: derived.denoise,
      levels,
    },
    flow: {
      file: 'retina-oct-flow.png',
      channels: [
        'superficial capillary plexus: ILM to IPL/INL (band 0)',
        'deep capillary plexus: IPL/INL to OPL (band 1)',
      ],
      value: `OCTA flow share, unorm, texel (x, y) = volume voxel (x, y); ${derived.flow}`,
      tails: derived.flowTails,
    },
  };
  out['retina-oct.json'] = Buffer.from(`${JSON.stringify(sidecar, null, 2)}\n`);
  return out;
}
