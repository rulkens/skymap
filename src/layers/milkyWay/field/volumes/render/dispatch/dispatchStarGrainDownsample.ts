import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import type { FieldVolumesDef } from '../../@types/FieldVolumesDef';
import { STAR_GRAIN_KEY } from '../../data/starGrainVolume.constants';
import { starGrainGroups } from '../../utils/starGrainGroups';
import { starGrainLevelView } from '../../utils/starGrainLevelView';
import { STAR_GRAIN_DOWNSAMPLE_LAYOUT } from '../layouts/starGrainDownsampleLayout';

/** Box-filters scratch level `mip - 1` into level `mip`. */
export const dispatchStarGrainDownsample: DispatchFn<FieldVolumesDef, [mip: number]> = (
  pass,
  volumes,
  mip,
) => {
  const { levels } = resourcesFor(
    volumes.device,
    volumes.resources.starGrainScratch,
    STAR_GRAIN_KEY,
  );
  pass.setPipeline(volumes.pipelines.starGrainDownsample);
  pass.setBindGroup(
    0,
    bindGroup(volumes.device, STAR_GRAIN_DOWNSAMPLE_LAYOUT, {
      src: starGrainLevelView(levels, mip - 1),
      dst: starGrainLevelView(levels, mip),
    }),
  );
  const groups = starGrainGroups(mip);
  pass.dispatchWorkgroups(groups, groups, groups);
};
