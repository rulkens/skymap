import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import { CUT_WORKGROUP } from '../../../../../services/gpu/octree/octreeCutLayout';
import type { StarCatalogDef } from '../../../survey/@types/StarCatalogDef';
import type { StarSourceGpu } from '../../../survey/@types/StarSourceGpu';
import type { StarSurveyEntry } from '../../../survey/@types/StarSurveyEntry';
import type { StarCutGpu } from '../../@types/StarCutGpu';
import { starCutComputeGroup } from '../../utils/starCutComputeGroup';
import { starCutPoolRows } from '../../utils/starCutPoolRows';

/** One source's cut: histogram, then the pick threshold, then the emit of the leaf and aggregate lists. */
export const dispatchStarCut: DispatchFn<
  StarCatalogDef,
  [entry: StarSurveyEntry, gpu: StarSourceGpu, cut: StarCutGpu]
> = (pass, { device, pipelines }, { octree, slots }, gpu, cut) => {
  const groups = Math.ceil(starCutPoolRows(octree, slots) / CUT_WORKGROUP);
  pass.setBindGroup(0, starCutComputeGroup(device, gpu, cut));
  pass.setPipeline(pipelines.histogram);
  pass.dispatchWorkgroups(groups);
  pass.setPipeline(pipelines.pickThreshold);
  pass.dispatchWorkgroups(1);
  pass.setPipeline(pipelines.emit);
  pass.dispatchWorkgroups(groups);
};
