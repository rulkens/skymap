import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { StarSourceGpu } from '../../survey/@types/StarSourceGpu';
import type { StarCutGpu } from '../@types/StarCutGpu';
import { STAR_CUT_COMPUTE_LAYOUT } from '../render/layouts/starCutComputeLayout';

/** The cut kernels' `@group(0)` over one cut of a source (cached per buffer set). */
export function starCutComputeGroup(
  device: GPUDevice,
  { nodes, slotRows }: StarSourceGpu,
  cut: StarCutGpu,
): GPUBindGroup {
  return bindGroup(device, STAR_CUT_COMPUTE_LAYOUT, {
    uniforms: cut.uniforms,
    nodes,
    opacity: cut.opacity,
    leafList: cut.leafList,
    aggList: cut.aggList,
    draws: cut.draws,
    hist: cut.hist,
    slotRows,
  });
}
