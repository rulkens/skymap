/**
 * bakeRetinaAssets — the retina's two material maps at half size (two 4096² RGBA8 textures are
 * 128 MB on the GPU before mips) and `retina-material.json`, the decode constants and projection
 * read from the bake's own sidecar, so the shader's numbers ship with the texels they decode.
 * Both maps' alpha is data: halved without premultiplying, re-encoded losslessly and verified.
 */
import { readFileSync } from 'node:fs';

import sharp from 'sharp';

import type { EyeRetinaMaterial } from '../../src/layers/eye/globe/@types/EyeRetinaMaterial';
import { encodeRgbaPngLossless } from '../utils/eye/encodeRgbaPngLossless';
import { halveRetinaMaterial } from '../utils/eye/halveRetinaMaterial';
import { halveRetinaRelief } from '../utils/eye/halveRetinaRelief';
import { rawDataPath } from '../utils/io/rawDataRegistry';
import type { RetinaSidecar } from './@types/RetinaSidecar';

async function readSquareRgba(path: string): Promise<{ data: Buffer; size: number }> {
  const { data, info } = await sharp(path).raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4 || info.width !== info.height || info.width % 2 !== 0) {
    throw new Error(
      `${path}: expected an even square RGBA map, got ${info.width}x${info.height}x${info.channels}`,
    );
  }
  return { data, size: info.width };
}

async function pngOf(rgba: Buffer, size: number): Promise<Buffer> {
  const png = await sharp(rgba, { raw: { width: size, height: size, channels: 4 } })
    .png()
    .toBuffer();
  return encodeRgbaPngLossless(png);
}

export async function bakeRetinaAssets(): Promise<Record<string, Buffer>> {
  const sidecar = JSON.parse(readFileSync(rawDataPath('eye.retinaDisc'), 'utf8')) as RetinaSidecar;
  const { decode, constants } = sidecar.material;
  const material: EyeRetinaMaterial = {
    albedoScale: decode.albedoScale,
    dMax: decode.dMax,
    normalScale: decode.normalScale,
    oxy: constants.oxy,
    deoxy: constants.deoxy,
    centreZMm: sidecar.centreMm[2],
    edgePsiDeg: sidecar.edgePsiDeg,
  };
  const missing = Object.entries(material).filter(([, value]) => value === undefined);
  if (missing.length > 0) {
    throw new Error(`retina_disc.json lacks ${missing.map(([key]) => key).join(', ')}`);
  }

  const albedo = await readSquareRgba(rawDataPath('eye.retinaMaterial'));
  const relief = await readSquareRgba(rawDataPath('eye.retinaRelief'));
  return {
    'retina-material.png': await pngOf(
      halveRetinaMaterial(albedo.data, albedo.size),
      albedo.size / 2,
    ),
    'retina-relief.png': await pngOf(
      halveRetinaRelief(relief.data, relief.size, material.normalScale),
      relief.size / 2,
    ),
    'retina-material.json': Buffer.from(`${JSON.stringify(material, null, 2)}\n`),
  };
}
