import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import type { FieldVolumesDef } from '../../@types/FieldVolumesDef';
import { STAR_GRAIN_KEY } from '../../data/starGrainVolume.constants';
import { starGrainGroups } from '../../utils/starGrainGroups';
import { starGrainLevelView } from '../../utils/starGrainLevelView';
import { STAR_GRAIN_POINTS_LAYOUT } from '../layouts/starGrainPointsLayout';

/** The point field with the contrast applied, into the scratch's finest level. */
export const dispatchStarGrainPoints: DispatchFn<FieldVolumesDef, []> = (pass, volumes) => {
  const { levels, params } = resourcesFor(
    volumes.device,
    volumes.resources.starGrainScratch,
    STAR_GRAIN_KEY,
  );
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
