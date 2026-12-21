import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import type { FieldVolumesDef } from '../../@types/FieldVolumesDef';
import {
  STAR_GRAIN_KEY,
  STAR_GRAIN_LEVEL_BYTES,
  STAR_GRAIN_LEVEL_OFFSETS,
  STAR_GRAIN_MIP_LEVELS,
} from '../../data/starGrainVolume.constants';
import { starGrainGroups } from '../../utils/starGrainGroups';
import { starGrainLevelView } from '../../utils/starGrainLevelView';
import { STAR_GRAIN_PACK_LAYOUT } from '../layouts/starGrainPackLayout';

/** Divides scratch level `mip` by the volume's mean (the top level) and packs it as half-float rows. */
export const dispatchStarGrainPack: DispatchFn<FieldVolumesDef, [mip: number]> = (
  pass,
  volumes,
  mip,
) => {
  const { levels, packed } = resourcesFor(
    volumes.device,
    volumes.resources.starGrainScratch,
    STAR_GRAIN_KEY,
  );
  pass.setPipeline(volumes.pipelines.starGrainPack);
  pass.setBindGroup(
    0,
    bindGroup(volumes.device, STAR_GRAIN_PACK_LAYOUT, {
      src: starGrainLevelView(levels, mip),
      meanTexel: starGrainLevelView(levels, STAR_GRAIN_MIP_LEVELS - 1),
      packedRows: {
        buffer: packed,
        offset: STAR_GRAIN_LEVEL_OFFSETS[mip]!,
        size: STAR_GRAIN_LEVEL_BYTES[mip]!,
      },
    }),
  );
  const groups = starGrainGroups(mip);
  pass.dispatchWorkgroups(groups, groups, groups);
};
