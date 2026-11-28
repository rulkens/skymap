/**
 * buildEyeMesh — the stand-in eyeball as a `MeshAsset`, built in the browser: a hollow globe with
 * the pupil left open at +Z, so the inside shows through it (the mesh pipeline culls nothing).
 * Matte off-white, with a dark iris ring keyed to latitude in a one-column albedo strip; the
 * photoreal eye replaces all of it.
 */

import type { MeshAsset } from '../../../../@types/data/mesh/MeshAsset';
import { uvSphereGeometry } from '../../../../utils/meshBodies/uvSphereGeometry';
import { EYE_IRIS_RADIUS_M, EYE_PUPIL_RADIUS_M, EYE_RADIUS_M } from '../data/eye.constants';

const SEGMENTS = 64;
const RINGS = 48;
// v = theta / π down the strip; enough rows to keep the iris edge within a ring's width.
const STRIP_ROWS = 64;
const SCLERA_SRGB = [235, 230, 222, 255];
const IRIS_SRGB = [70, 80, 95, 255];
// glTF ORM: no baked occlusion, roughness 0.9, not metallic.
const MATTE_ORM = [255, 230, 0, 255];
const FLAT_NORMAL = [128, 128, 255, 255];

function bitmap(width: number, height: number, rgba: readonly number[]): Promise<ImageBitmap> {
  const pixels = new ImageData(new Uint8ClampedArray(rgba), width, height);
  return createImageBitmap(pixels, { colorSpaceConversion: 'none' });
}

export async function buildEyeMesh(): Promise<MeshAsset> {
  const irisV = Math.asin(EYE_IRIS_RADIUS_M / EYE_RADIUS_M) / Math.PI;
  const strip = Array.from({ length: STRIP_ROWS }, (_, row) =>
    (row + 0.5) / STRIP_ROWS < irisV ? IRIS_SRGB : SCLERA_SRGB,
  ).flat();
  const [albedo, metalRough, normalMap] = await Promise.all([
    bitmap(1, STRIP_ROWS, strip),
    bitmap(1, 1, MATTE_ORM),
    bitmap(1, 1, FLAT_NORMAL),
  ]);
  const openingRad = Math.asin(EYE_PUPIL_RADIUS_M / EYE_RADIUS_M);
  return {
    ...uvSphereGeometry(EYE_RADIUS_M, SEGMENTS, RINGS, openingRad),
    albedo,
    metalRough,
    normalMap,
  };
}
