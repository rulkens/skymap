import { describe, expect, it } from 'vitest';
import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import KEPLER from '../../../../src/services/gpu/shaders/asteroids/kepler/compute.wesl?static';
import RING_REDUCE from '../../../../src/services/gpu/shaders/milkyWay/ismMap/ringReduce.wesl?static';
import CUBE_BLIT from '../../../../src/services/gpu/shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';
import CONSTELLATION_VERTEX from '../../../../src/services/gpu/shaders/constellations/vertex.wesl?static';
import CONSTELLATION_FRAGMENT from '../../../../src/services/gpu/shaders/constellations/fragment.wesl?static';

describe('bindGroupLayoutOf', () => {
  it('lists the names in binding order, with the rows the types are made from', () => {
    const layout = bindGroupLayoutOf(KEPLER, 0);
    expect(layout.order).toEqual([
      'kepler',
      'elementsA',
      'elementsB',
      'extra',
      'visible',
      'visibleTags',
      'draws',
    ]);
    expect(layout.vars.kepler).toMatchObject({ kind: 'uniform', type: 'KeplerUniforms' });
  });

  it('applies an override by name', () => {
    const plain = bindGroupLayoutOf(CUBE_BLIT, 0);
    const overridden = bindGroupLayoutOf(CUBE_BLIT, 0, {
      skyCube: { sampleType: 'unfilterable-float' },
      skySampler: { type: 'non-filtering' },
      blit: { hasDynamicOffset: true },
    });
    expect(plain.entries[1]!.texture!.sampleType).toBe('float');
    expect(overridden.entries[1]!.texture!.sampleType).toBe('unfilterable-float');
    expect(overridden.entries[2]!.sampler!.type).toBe('non-filtering');
    expect(overridden.entries[0]!.buffer!.hasDynamicOffset).toBe(true);
  });

  it('rejects an override for a variable the group does not have', () => {
    expect(() => bindGroupLayoutOf(CUBE_BLIT, 0, { nope: {} } as never)).toThrow(/no variable/);
  });

  it('ORs the stages a binding is used at across modules', () => {
    const layout = bindGroupLayoutOf([CONSTELLATION_VERTEX, CONSTELLATION_FRAGMENT], 0);
    expect(layout.entries[0]!.visibility).toBe(GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
  });

  it('with an entry, keeps only the variables that entry reaches', () => {
    const layout = bindGroupLayoutOf(RING_REDUCE, 0, {}, { entry: 'csSurvivorSum' });
    expect(layout.order).toEqual(['survivorParams', 'massBuf', 'renormScaleOut']);
    expect(layout.entries.map((e) => e.binding)).toEqual([2, 3, 4]);
    expect(bindGroupLayoutOf(RING_REDUCE, 0).order).toHaveLength(11);
    // @ts-expect-error csNope is no entry point of the module
    expect(() => bindGroupLayoutOf(RING_REDUCE, 0, {}, { entry: 'csNope' })).not.toThrow();
  });

  it('gives an entry the stage of that entry only', () => {
    const layout = bindGroupLayoutOf(
      [CONSTELLATION_VERTEX, CONSTELLATION_FRAGMENT],
      0,
      {},
      { entry: 'fs' },
    );
    expect(layout.entries.every((e) => e.visibility === GPUShaderStage.FRAGMENT)).toBe(true);
  });
});
