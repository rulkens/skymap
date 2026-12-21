import { describe, expect, it } from 'vitest';
import { computePipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { createStarCatalogRenderer } from '../../../../../src/layers/starCatalog/survey/render/starCatalogRenderer';
import { createStarCatalogPickRenderer } from '../../../../../src/layers/starCatalog/survey/render/starCatalogPickRenderer';

// The cut's three kernels share one module over disjoint binding ranges, and the pick shares the
// draw's layouts: only the fake's entry-point-aware layout check catches a layout that omits a
// binding its own entry point reaches.
describe('survey star pipeline specs', () => {
  it('every spec materialises through the fake device, layout checked against its WGSL', async () => {
    const device = fakeGpuDevice();
    const specs = [
      ...Object.values(
        createStarCatalogRenderer(device, { targetFormat: 'rgba16float' }).pipelines,
      ),
      ...Object.values(createStarCatalogPickRenderer(device, { reversedZ: true }).pipelines),
    ] as { label: string; compute?: unknown }[];
    expect(specs).toHaveLength(6);
    for (const spec of specs) {
      const make = spec.compute ? computePipeline : renderPipeline;
      await expect(make(device, spec as never), spec.label).resolves.toBeDefined();
    }
  });
});
