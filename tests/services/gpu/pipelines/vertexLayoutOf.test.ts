import { describe, expect, it } from 'vitest';
import { vertexLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import GLINT from '../../../../src/services/gpu/shaders/bodies/bodyGlint/vertex.wesl?static';
import EARTH from '../../../../src/services/gpu/shaders/bodies/earth/vertex.wesl?static';

describe('vertexLayoutOf', () => {
  it('packs every input in location order, formats from the WGSL types', () => {
    const {
      fields,
      record: _record,
      ...layout
    } = vertexLayoutOf(GLINT, 'vs', {
      stepMode: 'instance',
    });
    expect(fields).toEqual(['position', 'color', 'brightness']);
    expect(layout).toEqual({
      arrayStride: 28,
      stepMode: 'instance',
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32' },
      ],
    });
  });

  it('gives one buffer per attribute when each input is picked alone', () => {
    const uv = vertexLayoutOf(EARTH, 'vs', { stepMode: 'vertex', fields: ['uv'] });
    expect(uv).toMatchObject({
      arrayStride: 8,
      stepMode: 'vertex',
      attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x2' }],
    });
  });

  it('takes an override for what the type does not fix and sizes the stride from it', () => {
    const packed = vertexLayoutOf(GLINT, 'vs', {
      stepMode: 'instance',
      overrides: { color: 'unorm8x4' },
    });
    expect(packed.attributes).toEqual([
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'unorm8x4' },
      { shaderLocation: 2, offset: 16, format: 'float32' },
    ]);
    expect(packed.arrayStride).toBe(20);
    expect(packed.record.fields.color).toMatchObject({ kind: 'scalar', scalar: 'u32', offset: 12 });
  });

  it('rejects an unknown entry point or input', () => {
    expect(() => vertexLayoutOf(GLINT, 'nope' as never, { stepMode: 'vertex' })).toThrow(/entry/);
    expect(() =>
      vertexLayoutOf(GLINT, 'vs', { stepMode: 'vertex', fields: ['nope'] as never }),
    ).toThrow(/no input/);
  });

  it('is a type error to name an entry point or an input the shader lacks', () => {
    const calls = [
      // @ts-expect-error the shader has no entry point 'fs'
      () => vertexLayoutOf(GLINT, 'fs', { stepMode: 'vertex' }),
      // @ts-expect-error the entry point has no input 'normal'
      () => vertexLayoutOf(GLINT, 'vs', { stepMode: 'vertex', fields: ['normal'] }),
      // @ts-expect-error an override names an input of the buffer
      () => vertexLayoutOf(GLINT, 'vs', { stepMode: 'vertex', overrides: { normal: 'unorm8x4' } }),
    ];
    expect(calls).toHaveLength(3);
  });
});
