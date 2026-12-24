/**
 * Each extincted pipeline places the extinction layout at the group its shader declares the row
 * in, and its plain twin carries no group from there on (the extinction group is last, so the
 * others keep their indices). A drift is a WebGPU validation error the GPU-less suite never sees,
 * so it is pinned here.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { extinctedUpsamplePipeline } from '../../../src/services/gpu/renderers/upsample/render/pipelines/extinctedUpsamplePipeline';
import { starCatalogPipeline } from '../../../src/layers/starCatalog/survey/render/pipelines/starCatalogPipeline';
import { starCatalogPickPipeline } from '../../../src/layers/starCatalog/survey/render/pipelines/starCatalogPickPipeline';
import { starPointPipeline } from '../../../src/layers/starCatalog/seededStars/render/pipelines/starPointPipeline';
import { STAR_EXTINCTION_LAYOUT } from '../../../src/layers/starCatalog/survey/render/layouts/starExtinctionLayout';
import { STAR_EXTINCTION_POINTS_LAYOUT } from '../../../src/layers/starCatalog/seededStars/render/layouts/starExtinctionPointsLayout';
import { EXTINCTED_UPSAMPLE_LAYOUT } from '../../../src/services/gpu/renderers/upsample/render/layouts/extinctedUpsampleLayout';

function shaderGroup(path: string): number {
  const source = readFileSync(join(process.cwd(), 'src/services/gpu/shaders', path), 'utf-8');
  const match = /@group\((\d+)\)\s*@binding\(0\)\s*var\s+extinctionRow\b/.exec(source);
  expect(match, `${path} declares no extinctionRow`).not.toBeNull();
  return Number(match![1]);
}

const layoutOf = (spec: RenderPipelineSpec) => spec.layout as readonly unknown[];

describe('pipelines ↔ the extinction group their shaders read', () => {
  it('survey visual pipelines: extincted at the declared group, plain without it', () => {
    expect(shaderGroup('starCatalog/fragment.wesl')).toBe(shaderGroup('starCatalog/vertex.wesl'));
    const group = shaderGroup('starCatalog/vertex.wesl');
    for (const entryPoint of ['fs', 'fsLinear'] as const) {
      const options = { label: 'test', entryPoint, targetFormat: 'rgba16float' } as const;
      expect(
        layoutOf(starCatalogPipeline({ ...options, variant: 'extincted' })).indexOf(
          STAR_EXTINCTION_LAYOUT,
        ),
      ).toBe(group);
      expect(layoutOf(starCatalogPipeline({ ...options, variant: 'plain' }))).toHaveLength(group);
    }
  });

  it('survey pick pipeline: plain, with no group from the extinction one on', () => {
    expect(layoutOf(starCatalogPickPipeline({ reversedZ: true }))).toHaveLength(
      shaderGroup('starCatalog/vertex.wesl'),
    );
  });

  it('seeded star points pipeline', () => {
    const group = shaderGroup('bodies/starPoints/vertex.wesl');
    const options = { targetFormat: 'rgba16float' } as const;
    expect(
      layoutOf(starPointPipeline({ ...options, variant: 'extincted' })).indexOf(
        STAR_EXTINCTION_POINTS_LAYOUT,
      ),
    ).toBe(group);
    expect(layoutOf(starPointPipeline({ ...options, variant: 'plain' }))).toHaveLength(group);
  });

  it('the extincted upsample pipeline', () => {
    expect(
      layoutOf(extinctedUpsamplePipeline({ targetFormat: 'rgba16float' })).indexOf(
        EXTINCTED_UPSAMPLE_LAYOUT,
      ),
    ).toBe(shaderGroup('additiveUpsample/extinctedFragment.wesl'));
  });
});
