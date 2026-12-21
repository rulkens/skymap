import type { FlowFieldGpu } from '../@types/FlowFieldGpu';
import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import { cachedBindGroup } from '../../../../services/gpu/resources/cachedBindGroup';
import { FLOW_COMPUTE_LAYOUT } from '../render/layouts/flowComputeLayout';

/** The committed cube, or null before the first upload and after `clearFlowField`. */
export function flowFieldGpu(flow: FlowFieldRenderer): FlowFieldGpu | null {
  const { device, resources } = flow;
  const entry = resources.cubes.cache.values().next();
  if (entry.done) return null;
  return {
    modelMatrix: resources.cubeModel,
    computeGroup: cachedBindGroup(
      device,
      FLOW_COMPUTE_LAYOUT,
      resources.part,
      entry.value.cube,
      resources.cubeSampler,
      resources.integratorUniforms,
      resources.trail,
      resources.acc,
    ),
  };
}
