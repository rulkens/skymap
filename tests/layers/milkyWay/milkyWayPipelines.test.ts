import { describe, expect, it } from 'vitest';
import { computePipeline } from '../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { renderPipeline } from '../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import { createMilkyWayCloudRenderer } from '../../../src/layers/milkyWay/cloud/render/milkyWayCloudRenderer';
import { createMilkyWayPickRenderer } from '../../../src/layers/milkyWay/picking/render/milkyWayPickRenderer';

// The ring-reduce, dust-CDF and orientation modules hold several entry points
// over disjoint binding ranges, so only the fake's entry-point-aware layout
// check can catch a spec whose layout omits a binding its own kernel reaches.
const MODULES = import.meta.glob<Record<string, unknown>>(
  '../../../src/layers/milkyWay/**/*Pipelines.ts',
  { eager: true },
);

type AnySpec = { label: string; compute?: unknown; vertex?: unknown };
const RENDERERS = [
  createMilkyWayCloudRenderer(fakeGpuDevice(), { targetFormat: 'rgba16float' }),
  createMilkyWayPickRenderer(fakeGpuDevice(), { reversedZ: true }),
];
const specs = [
  ...RENDERERS.flatMap((renderer) => Object.values(renderer.specs) as AnySpec[]),
  ...Object.values(MODULES).flatMap((m) =>
    Object.entries(m)
      .filter(([name]) => name.endsWith('_PIPELINE'))
      .map(([, spec]) => spec as AnySpec),
  ),
];

describe('Milky Way pipeline specs', () => {
  it('every spec materialises through the fake device, layout checked against its WGSL', async () => {
    expect(specs.length).toBeGreaterThan(20);
    const device = fakeGpuDevice();
    for (const spec of specs) {
      const make = spec.compute ? computePipeline : renderPipeline;
      await expect(make(device, spec as never), spec.label).resolves.toBeDefined();
    }
  });
});
