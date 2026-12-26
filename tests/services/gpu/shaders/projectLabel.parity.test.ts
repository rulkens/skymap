/**
 * lib/projectLabel.wesl vs its TS twins: the kind codes, and both structs' field names
 * against the TS types. A drift reads garbage on the GPU, silently.
 */
import { describe, expect, it } from 'vitest';
import type { OutputProjection } from '../../../../src/@types/rendering/OutputProjection';
import type { ProjectedLabel } from '../../../../src/@types/rendering/ProjectedLabel';
import { LIFT_ZENITH_MARGIN_RAD } from '../../../../src/data/labels/liftZenithMarginRad';
import { PARALLEL_TANGENT_EPS } from '../../../../src/data/labels/parallelTangentEps';
import { OUTPUT_PROJECTION_KIND_CODE } from '../../../../src/services/gpu/renderers/labels/data/outputProjectionKindCode.constants';
import { readShaderSource } from '../../../../tools/utils/wgsl/readShaderSource';
import { weslF32Constant } from '../../../helpers/wesl/weslF32Constant';

const source = readShaderSource('src/services/gpu/shaders/lib/projectLabel.wesl');

// Every component of every field carries its own sentinel (kind 'pinhole' is code 0),
// so a swapped pair of components inside one field fails too.
const projection: OutputProjection = {
  kind: 'pinhole',
  viewFromWorld: [101, 102, 103, 104, 105, 106, 107, 108, 109],
  camHi: [110, 111, 112],
  camLo: [113, 114, 115],
  up3: [116, 117, 118],
  sizePx: [119, 120],
  centrePx: [121, 122],
  focalPx: 123,
  pxScale: 124,
};
const projected: ProjectedLabel = { px: [0, 0], pxPerRad: 0, up: [0, 0], visible: false };

describe('lib/projectLabel.wesl parity', () => {
  it('the kind codes the uniform carries are the constants the shader branches on', () => {
    const wgslCode = (name: string) =>
      Number(new RegExp(`const\\s+${name}\\s*:\\s*u32\\s*=\\s*(\\d+)u\\s*;`).exec(source)![1]);
    expect(OUTPUT_PROJECTION_KIND_CODE.pinhole).toBe(wgslCode('KIND_PINHOLE'));
    expect(OUTPUT_PROJECTION_KIND_CODE.equidistant).toBe(wgslCode('KIND_EQUIDISTANT'));
    expect(wgslCode('KIND_EQUIDISTANT')).not.toBe(wgslCode('KIND_PINHOLE'));
  });

  it('the fisheye branch is taken on the equidistant code and measures its angle with atan2', () => {
    expect(source).toMatch(/projection\.kind\s*==\s*KIND_EQUIDISTANT/);
    expect(source).toMatch(/\batan2\s*\(/);
    expect(source).not.toMatch(/\bacos\s*\(/);
  });

  it("the card's hand and its zenith fallback are labelCornerPx.ts's", () => {
    // TS: right = cross(cardUp, dir), fallback up (0, 0, −1); a swap mirrors every dome label.
    const body = /fn labelCornerPx\([\s\S]*?\n}/.exec(source)![0];
    expect(body).toMatch(/cross\(cardUp,\s*dir\)/);
    expect(body).toMatch(/cardUp = vec3<f32>\(0\.0, 0\.0, -1\.0\)/);
    expect(body).toMatch(/across \* offsetPx\.x \+ anchor\.up \* offsetPx\.y/);
    expect(source).toMatch(/fn unprojectLabel\(/);
  });

  it('projectLabel.wesl names the same fields as projectLabel.ts', () => {
    const names = (struct: string) =>
      [
        ...new RegExp(`struct\\s+${struct}\\s*\\{([^}]*)\\}`)
          .exec(source)![1]!
          .matchAll(/(\w+)\s*:/g),
      ]
        .map((m) => m[1]!)
        .sort();
    expect(names('OutputProjection')).toEqual(Object.keys(projection).sort());
    expect(names('ProjectedLabel')).toEqual(Object.keys(projected).sort());
    expect(weslF32Constant(source, 'PARALLEL_TANGENT_EPS')).toBe(PARALLEL_TANGENT_EPS);
    expect(weslF32Constant(source, 'LIFT_ZENITH_MARGIN_RAD')).toBe(LIFT_ZENITH_MARGIN_RAD);
  });
});
