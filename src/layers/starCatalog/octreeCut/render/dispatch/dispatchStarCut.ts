import type { Ready } from '../../../../../@types/rendering/Ready';
import { CUT_WORKGROUP } from '../../../../../services/gpu/octree/octreeCutLayout';
import type { StarCatalogDef } from '../../../survey/@types/StarCatalogDef';
import type { OctreeCutSource } from '../../@types/OctreeCutSource';
import type { OctreeCutState } from '../../@types/OctreeCutState';
import { starCutPoolRows } from '../../utils/starCutPoolRows';

/** One source's cut: histogram, then the pick threshold, then the emit of the leaf and aggregate lists. */
export function dispatchStarCut(
  pass: GPUComputePassEncoder,
  { pipelines }: Ready<StarCatalogDef>,
  { octree, slots }: OctreeCutSource,
  state: OctreeCutState,
): void {
  const groups = Math.ceil(starCutPoolRows(octree, slots) / CUT_WORKGROUP);
  pass.setBindGroup(0, state.computeBindGroup);
  pass.setPipeline(pipelines.histogram);
  pass.dispatchWorkgroups(groups);
  pass.setPipeline(pipelines.pickThreshold);
  pass.dispatchWorkgroups(1);
  pass.setPipeline(pipelines.emit);
  pass.dispatchWorkgroups(groups);
}
