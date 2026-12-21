import { createPlacementRenderer } from '../../../src/layers/milkyWay/field/placement/render/placementRenderer';
import { ready } from '../../../src/services/gpu/ready';
import { fakeGpuDevice } from '../gpu/fakeGpuDevice';
import { fakeComputePass } from '../gpu/fakePass';
import { landSpecs } from '../gpu/landSpecs';

/** The placement renderer on the fake device, pipelines compiled, with a compute pass to dispatch into. */
export async function readyPlacement() {
  const device = fakeGpuDevice();
  const created = createPlacementRenderer(device);
  await landSpecs(device, Object.values(created.pipelines));
  return { device, placement: ready(device, created)!, pass: fakeComputePass(device).pass };
}
