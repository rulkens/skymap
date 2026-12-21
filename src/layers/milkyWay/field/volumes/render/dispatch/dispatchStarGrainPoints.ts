import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import type { FieldVolumesDef } from '../../@types/FieldVolumesDef';
import { starGrainGroups } from '../../utils/starGrainGroups';
import { starGrainLevelView } from '../../utils/starGrainLevelView';
import { starGrainResources } from '../../utils/starGrainResources';
import { STAR_GRAIN_POINTS_LAYOUT } from '../layouts/starGrainPointsLayout';

/** The point field with the contrast applied, into the scratch's finest level. */
export const dispatchStarGrainPoints: DispatchFn<FieldVolumesDef, []> = (pass, volumes) => {
  const { levels, params } = starGrainResources(volumes);
  pass.setPipeline(volumes.pipelines.starGrainPoints);
  pass.setBindGroup(
    0,
    bindGroup(volumes.device, STAR_GRAIN_POINTS_LAYOUT, {
      dst: starGrainLevelView(levels, 0),
      bakeParams: params,
    }),
  );
  const groups = starGrainGroups(0);
  pass.dispatchWorkgroups(groups, groups, groups);
};
