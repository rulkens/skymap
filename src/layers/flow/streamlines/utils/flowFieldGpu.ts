import type { Resourced } from '../../../../@types/rendering/Resourced';
import type { FlowFieldDef } from '../@types/FlowFieldDef';
import type { FlowFieldGpu } from '../@types/FlowFieldGpu';
import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { FLOW_COMPUTE_LAYOUT } from '../render/layouts/flowComputeLayout';

/** The committed cube, or null before the first upload and after `clearFlowField`. */
export function flowFieldGpu(flow: Resourced<FlowFieldDef>): FlowFieldGpu | null {
  const { device, resources } = flow;
  const entry = resources.cubes.cache.values().next();
  if (entry.done) return null;
  return {
    modelMatrix: resources.cubeModel,
    computeGroup: bindGroup(device, FLOW_COMPUTE_LAYOUT, {
      parts: resources.part,
      velTex: entry.value.cube,
      velSamp: resources.cubeSampler,
      params: resources.integratorUniforms,
      trail: resources.trail,
      acc: resources.acc,
    }),
  };
}
