import { describe, expect, it } from 'vitest';
import { computePipeline } from '../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { renderPipeline } from '../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import { createMilkyWayCloudRenderer } from '../../../src/layers/milkyWay/cloud/render/milkyWayCloudRenderer';
import { createGalaxyFieldRenderer } from '../../../src/layers/milkyWay/field/render/galaxyFieldRenderer';
import { createIsmMapRenderer } from '../../../src/layers/milkyWay/field/ismMap/render/ismMapRenderer';
import { createPlacementRenderer } from '../../../src/layers/milkyWay/field/placement/render/placementRenderer';
import { createFieldVolumesRenderer } from '../../../src/layers/milkyWay/field/volumes/render/fieldVolumesRenderer';
import { createFieldOverlayRenderer } from '../../../src/layers/milkyWay/field/overlay/render/fieldOverlayRenderer';
import { createMilkyWayPickRenderer } from '../../../src/layers/milkyWay/picking/render/milkyWayPickRenderer';

type AnySpec = { label: string; compute?: unknown; vertex?: unknown };
const RENDERERS = [
  createMilkyWayCloudRenderer(fakeGpuDevice(), { targetFormat: 'rgba16float' }),
  createMilkyWayPickRenderer(fakeGpuDevice(), { reversedZ: true }),
  createGalaxyFieldRenderer(fakeGpuDevice(), {
    hdrFormat: 'rgba16float',
    dustMapFormat: 'rgba16float',
  }),
  createIsmMapRenderer(fakeGpuDevice()),
  createPlacementRenderer(fakeGpuDevice()),
  createFieldVolumesRenderer(fakeGpuDevice()),
  createFieldOverlayRenderer(fakeGpuDevice(), 'rgba16float'),
];
// The ISM, placement and bake renderers hold several entry points over disjoint binding
// ranges, so only the fake's entry-point-aware layout check catches a spec whose layout
// omits a binding its own kernel reaches.
const specs = RENDERERS.flatMap((renderer) => Object.values(renderer.pipelines) as AnySpec[]);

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
