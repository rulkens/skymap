/**
 * The cell's shaders read the eye's uniform struct (eye/io.wesl `EyeUniforms`) through the eye's
 * light, while `writeCellUniforms` packs it by float offset: a field moved in io.wesl would light
 * the cell from garbage. Lays the struct out from the shader and checks each field the cell writes
 * lands where the struct says, and the light matches what the eye renderer writes for it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { EyeEnvironment } from '../../../../../../src/layers/eye/globe/@types/EyeEnvironment';
import { ENVIRONMENT_MEAN_RADIANCE } from '../../../../../../src/layers/eye/globe/data/environmentMeanRadiance.constant';
import { environmentIrradianceTerms } from '../../../../../../src/layers/eye/globe/utils/environmentIrradianceTerms';
import { weslStructLayout } from '../../../../../../tests/helpers/wesl/weslStructLayout';
import { EYE_UNIFORMS_BYTES } from '../../../../../../src/layers/eye/globe/data/uniforms/eyeUniformsLayout.constants';
import { writeCellUniforms } from '../../../../src/cell/utils/writeCellUniforms';

const io = readFileSync(join(process.cwd(), 'src/services/gpu/shaders/eye/io.wesl'), 'utf-8');
const ENVIRONMENT: EyeEnvironment = {
  faceSize: 1,
  mipCount: 1,
  cube: new ArrayBuffer(48),
  shRadiance: Array.from({ length: 9 }, (_, i) => [500 + i, 600 + i, 700 + i] as const),
  exposureScale: 3,
};

it('writes the view, the light and the cut at the struct’s offsets, the rest zero', () => {
  const struct = weslStructLayout(io, 'EyeUniforms', 'uniform');
  expect(struct.size).toBe(EYE_UNIFORMS_BYTES);
  const out = new Float32Array(EYE_UNIFORMS_BYTES / 4);
  const view = {
    viewProj: Float32Array.from({ length: 16 }, (_, i) => 100 + i),
    cameraPosMm: [201, 202, 203] as [number, number, number],
  };
  const clipPlane = [401, 402, 403, 404] as const;
  writeCellUniforms(out, view, ENVIRONMENT, 0.7, clipPlane);
  const exposure = ENVIRONMENT.exposureScale * ENVIRONMENT_MEAN_RADIANCE;
  const written: Record<string, ArrayLike<number>> = {
    viewProj: view.viewProj,
    cameraPosMm: view.cameraPosMm,
    envLight: [Math.cos(0.7), Math.sin(0.7), exposure, 1],
    envIrradiance: environmentIrradianceTerms(ENVIRONMENT.shRadiance, exposure),
    clipPlane,
  };
  for (const { name, offset } of struct.fields) {
    const at = offset / 4;
    const expected = written[name];
    if (expected === undefined) continue;
    expect(Array.from(out.subarray(at, at + expected.length)), name).toEqual(
      Array.from(expected, (v) => Math.fround(v)),
    );
  }
  expect(Object.keys(written).every((name) => struct.fields.some((f) => f.name === name))).toBe(
    true,
  );
  const nonZero = (values: ArrayLike<number>) => Array.from(values).filter((v) => v !== 0).length;
  const writtenFloats = Object.values(written).reduce((sum, values) => sum + nonZero(values), 0);
  expect(nonZero(out)).toBe(writtenFloats);
});
