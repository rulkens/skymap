/**
 * labels/io.wesl `LabelRecord`, `LabelStyle`, `RecordUniforms` and their flag constants vs the
 * TS layouts that write them. A drift reads garbage on the GPU, silently.
 */
import { describe, expect, it } from 'vitest';
import {
  LABEL_RECORD,
  LABEL_RECORD_FLAGS,
  LABEL_RECORD_WORDS,
} from '../../../../src/data/labels/labelRecordLayout';
import {
  LABEL_STYLE_FLAGS,
  LABEL_STYLE_GPU,
  LABEL_STYLE_GPU_WORDS,
} from '../../../../src/data/labels/labelStyleGpuLayout';
import { SCALE_UNITS } from '../../../../src/data/scaleUnits';
import { layoutWgslStruct } from '../../../../tools/utils/wgsl/layoutWgslStruct';
import { parseWgslStructFields } from '../../../../tools/utils/wgsl/parseWgslStructFields';
import { readShaderSource } from '../../../../tools/utils/wgsl/readShaderSource';
import { wgslPrimitiveLayout } from '../../../../tools/utils/wgsl/wgslPrimitiveLayout';
import { weslF32Constant } from '../../../helpers/wesl/weslF32Constant';

const IO = 'src/services/gpu/shaders/labels/io.wesl';

function layoutOf(struct: string) {
  return layoutWgslStruct(
    parseWgslStructFields(readShaderSource(IO), struct),
    (type) => wgslPrimitiveLayout(type)!,
  );
}

function wgslU32(name: string): number {
  const match = new RegExp(`const\\s+${name}\\s*:\\s*u32\\s*=\\s*(0x[0-9a-f]+|\\d+)u;`).exec(
    readShaderSource(IO),
  );
  return Number(match![1]);
}

describe('labels/io.wesl LabelRecord parity', () => {
  it('record layout matches io.wesl LabelRecord', () => {
    const { offsets, layout } = layoutWgslStruct(
      parseWgslStructFields(
        readShaderSource('src/services/gpu/shaders/labels/io.wesl'),
        'LabelRecord',
      ),
      (type) => wgslPrimitiveLayout(type)!,
    );
    const words = Object.fromEntries([...offsets].map(([name, bytes]) => [name, bytes / 4]));
    expect(words).toEqual(LABEL_RECORD);
    expect(layout.size).toBe(LABEL_RECORD_WORDS * 4);
  });

  it('style rows lay out as io.wesl LabelStyle', () => {
    const { offsets, layout } = layoutOf('LabelStyle');
    const words = Object.fromEntries([...offsets].map(([name, bytes]) => [name, bytes / 4]));
    expect(words).toEqual(LABEL_STYLE_GPU);
    expect(layout.size).toBe(LABEL_STYLE_GPU_WORDS * 4);
  });

  it('flag constants match the TS flags', () => {
    expect(wgslU32('STYLE_INDEX_MASK')).toBe(LABEL_RECORD_FLAGS.styleMask);
    expect(wgslU32('RECORD_GROUNDED')).toBe(LABEL_RECORD_FLAGS.grounded);
    expect(wgslU32('STYLE_ABOVE')).toBe(LABEL_STYLE_FLAGS.above);
    expect(wgslU32('STYLE_LEADER_FROM_RIM')).toBe(LABEL_STYLE_FLAGS.leaderFromRim);
    expect(wgslU32('STYLE_LEADER_COLOR')).toBe(LABEL_STYLE_FLAGS.leaderColor);
  });

  it('shader constants match their TS homes', () => {
    const mpcToKm = SCALE_UNITS.MPC_TO_M * SCALE_UNITS.M_TO_KM;
    const occlude = readShaderSource('src/services/gpu/shaders/labels/vertexOcclude.wesl');
    expect(weslF32Constant(occlude, 'MPC_TO_KM') / mpcToKm).toBeCloseTo(1, 12);
  });
});
