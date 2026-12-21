import { cachedBindGroup } from '../../../../../../services/gpu/resources/cachedBindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ismTexture } from '../../resident/utils/ismTexture';
import { RING_MEANS_LAYOUT } from '../layouts/ringMeansLayout';

/** One workgroup a ring: the dust channel's row means into `ringMeans`, which the present and both scans read. */
export const dispatchRingMeans: DispatchFn<IsmMapDef, []> = (pass, ism) => {
  const { device, resources, pipelines } = ism;
  pass.setPipeline(pipelines.ringMeans);
  pass.setBindGroup(
    0,
    cachedBindGroup(device, RING_MEANS_LAYOUT, ismTexture(ism, 'map'), resources.ringMeans),
  );
  pass.dispatchWorkgroups(ISM_MAP_RINGS);
};
