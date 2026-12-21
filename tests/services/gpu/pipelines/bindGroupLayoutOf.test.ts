import { describe, expect, it } from 'vitest';
import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import type { BindGroupLayoutSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import KEPLER from '../../../../src/services/gpu/shaders/asteroids/kepler/compute.wesl?static';
import CUBE_BLIT from '../../../../src/services/gpu/shaders/cubeFaceBlit/cubeFaceBlit.wesl?static';
import CONSTELLATION_VERTEX from '../../../../src/services/gpu/shaders/constellations/vertex.wesl?static';
import CONSTELLATION_FRAGMENT from '../../../../src/services/gpu/shaders/constellations/fragment.wesl?static';
import FILAMENT_VERTEX from '../../../../src/services/gpu/shaders/filaments/vertex.wesl?static';
import FILAMENT_FRAGMENT from '../../../../src/services/gpu/shaders/filaments/fragment.wesl?static';
import FLOW_VERTEX from '../../../../src/services/gpu/shaders/flow/vertex.wesl?static';
import FLOW_FRAGMENT from '../../../../src/services/gpu/shaders/flow/fragment.wesl?static';
import UPSAMPLE_VERTEX from '../../../../src/services/gpu/shaders/additiveUpsample/vertex.wesl?static';
import UPSAMPLE_FRAGMENT from '../../../../src/services/gpu/shaders/additiveUpsample/fragment.wesl?static';
import { ASTEROID_KEPLER_LAYOUT } from '../../../../src/layers/asteroids/kepler/render/layouts/asteroidKeplerLayout';
import { CONSTELLATION_LAYOUT } from '../../../../src/layers/constellations/figures/render/layouts/constellationLayout';
import { FILAMENT_LAYOUT } from '../../../../src/layers/cosmicWebFilaments/filaments/render/layouts/filamentLayout';
import { FLOW_RENDER_LAYOUT } from '../../../../src/layers/flow/streamlines/render/layouts/flowRenderLayout';
import { CUBE_FACE_BLIT_LAYOUT } from '../../../../src/services/gpu/renderers/cubeFaceBlit/render/layouts/cubeFaceBlitLayout';
import { UPSAMPLE_LAYOUT } from '../../../../src/services/gpu/renderers/upsample/render/layouts/upsampleLayout';

/** A layout entry with every WebGPU default written out, so `{}` and `{ type: 'filtering' }` compare equal. */
function canonical(entry: GPUBindGroupLayoutEntry) {
  return {
    binding: entry.binding,
    visibility: entry.visibility,
    buffer: entry.buffer && {
      type: entry.buffer.type ?? 'uniform',
      hasDynamicOffset: entry.buffer.hasDynamicOffset ?? false,
    },
    sampler: entry.sampler && { type: entry.sampler.type ?? 'filtering' },
    texture: entry.texture && {
      sampleType: entry.texture.sampleType ?? 'float',
      viewDimension: entry.texture.viewDimension ?? '2d',
      multisampled: entry.texture.multisampled ?? false,
    },
  };
}
const entriesOf = (layout: BindGroupLayoutSpec) => layout.entries.map(canonical);

// Parity with the hand-written layouts, deleted with them when the rest of the layouts convert.
describe('bindGroupLayoutOf equals the hand-written layout', () => {
  it.each([
    [
      'asteroid kepler (compute, storage kinds)',
      bindGroupLayoutOf(KEPLER, 0),
      ASTEROID_KEPLER_LAYOUT,
    ],
    [
      'constellations (uniform at both stages)',
      bindGroupLayoutOf([CONSTELLATION_VERTEX, CONSTELLATION_FRAGMENT], 0),
      CONSTELLATION_LAYOUT,
    ],
    ['filaments', bindGroupLayoutOf([FILAMENT_VERTEX, FILAMENT_FRAGMENT], 0), FILAMENT_LAYOUT],
    [
      'flow ribbons (vertex-only, read-only storage)',
      bindGroupLayoutOf([FLOW_VERTEX, FLOW_FRAGMENT], 0),
      FLOW_RENDER_LAYOUT,
    ],
    [
      'cube face blit (one module, cube texture)',
      bindGroupLayoutOf(CUBE_BLIT, 0),
      CUBE_FACE_BLIT_LAYOUT,
    ],
    [
      'additive upsample (texture + sampler)',
      bindGroupLayoutOf([UPSAMPLE_VERTEX, UPSAMPLE_FRAGMENT], 0),
      UPSAMPLE_LAYOUT,
    ],
  ])('%s', (_name, generated, handWritten) => {
    expect(entriesOf(generated)).toEqual(entriesOf(handWritten));
  });
});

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
});
