/**
 * Each pipeline places the extinction layout at the group its shader declares the row in. A drift
 * is a WebGPU validation error the GPU-less suite never sees, so it is pinned here.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { EXTINCTION_LAYOUT } from '../../../src/services/gpu/bindGroupLayouts/extinction';
import { extinctedUpsamplePipeline } from '../../../src/services/gpu/renderers/upsample/render/pipelines/extinctedUpsamplePipeline';
import { starCatalogPipeline } from '../../../src/layers/starCatalog/survey/render/pipelines/starCatalogPipeline';
import { starCatalogPickPipeline } from '../../../src/layers/starCatalog/survey/render/pipelines/starCatalogPickPipeline';
import { starPointPipeline } from '../../../src/layers/starCatalog/seededStars/render/pipelines/starPointPipeline';

function shaderGroup(path: string): number {
  const source = readFileSync(join(process.cwd(), 'src/services/gpu/shaders', path), 'utf-8');
  const match = /@group\((\d+)\)\s*@binding\(0\)\s*var\s+extinctionRow\b/.exec(source);
  expect(match, `${path} declares no extinctionRow`).not.toBeNull();
  return Number(match![1]);
}

const groupOf = (spec: RenderPipelineSpec) =>
  (spec.layout as readonly unknown[]).indexOf(EXTINCTION_LAYOUT);

describe('pipelines ↔ the extinction group their shaders read', () => {
  it('survey visual and pick pipelines', () => {
    expect(shaderGroup('starCatalog/fragment.wesl')).toBe(shaderGroup('starCatalog/vertex.wesl'));
    const visual = starCatalogPipeline({
      label: 'test',
      entryPoint: 'fs',
      targetFormat: 'rgba16float',
    });
    const pick = starCatalogPickPipeline({ reversedZ: true });
    for (const spec of [visual, pick]) {
      expect(groupOf(spec)).toBe(shaderGroup('starCatalog/vertex.wesl'));
    }
  });

  it('seeded star points pipeline', () => {
    expect(groupOf(starPointPipeline({ targetFormat: 'rgba16float' }))).toBe(
      shaderGroup('bodies/starPoints/vertex.wesl'),
    );
  });

  it('the extincted upsample pipeline', () => {
    expect(groupOf(extinctedUpsamplePipeline({ targetFormat: 'rgba16float' }))).toBe(
      shaderGroup('additiveUpsample/extinctedFragment.wesl'),
    );
  });
});
