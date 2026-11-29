import type { EyeEnvironment } from '../../../../@types/eye/EyeEnvironment';

const FORMAT = 'cube-f16-rgba-v1';
const BYTES_PER_TEXEL = 8;
const CUBE_FACES = 6;

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`eye environment: ${url} answered ${response.status}`);
  return response;
}

/**
 * One environment's meta JSON and cube file, checked against each other. A dev server answers a
 * missing file with its HTML index and a 200, so the cube's exact byte count is the real check.
 */
export async function loadEyeEnvironment(
  metaUrl: string,
  cubeUrl: string,
): Promise<EyeEnvironment> {
  const [meta, cube] = await Promise.all([
    fetchOk(metaUrl).then((r) => r.json() as Promise<Record<string, unknown>>),
    fetchOk(cubeUrl).then((r) => r.arrayBuffer()),
  ]);
  const faceSize = meta.baseSize as number;
  const mipCount = meta.mipCount as number;
  const sh = (meta.sh as { radianceCoefficients?: unknown } | undefined)?.radianceCoefficients;
  if (meta.format !== FORMAT || !Array.isArray(sh) || sh.length !== 9) {
    throw new Error(`eye environment: ${metaUrl} is not ${FORMAT} with 9 SH coefficients`);
  }
  let expected = 0;
  for (let mip = 0; mip < mipCount; mip++) {
    expected += CUBE_FACES * (faceSize >> mip) ** 2 * BYTES_PER_TEXEL;
  }
  if (cube.byteLength !== expected) {
    throw new Error(
      `eye environment: ${cubeUrl} has ${cube.byteLength} bytes, ${expected} expected`,
    );
  }
  return {
    faceSize,
    mipCount,
    cube,
    shRadiance: sh as EyeEnvironment['shRadiance'],
    exposureScale: meta.exposureScale as number,
  };
}
