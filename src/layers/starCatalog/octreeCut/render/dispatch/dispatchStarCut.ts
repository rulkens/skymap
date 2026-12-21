import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import { CUT_WORKGROUP } from '../../../../../services/gpu/octree/octreeCutLayout';
import type { StarCatalogDef } from '../../../survey/@types/StarCatalogDef';
import type { OctreeCutSource } from '../../@types/OctreeCutSource';
import type { OctreeCutState } from '../../@types/OctreeCutState';
import { starCutPoolRows } from '../../utils/starCutPoolRows';

/** One source's cut: histogram, then the pick threshold, then the emit of the leaf and aggregate lists. */
export const dispatchStarCut: DispatchFn<
  StarCatalogDef,
  [source: OctreeCutSource, state: OctreeCutState]
> = (pass, { pipelines }, { octree, slots }, state) => {
  const groups = Math.ceil(starCutPoolRows(octree, slots) / CUT_WORKGROUP);
  pass.setBindGroup(0, state.computeBindGroup);
  pass.setPipeline(pipelines.histogram);
  pass.dispatchWorkgroups(groups);
  pass.setPipeline(pipelines.pickThreshold);
  pass.dispatchWorkgroups(1);
  pass.setPipeline(pipelines.emit);
  pass.dispatchWorkgroups(groups);
};
