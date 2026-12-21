import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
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
    bindGroup(device, RING_MEANS_LAYOUT, {
      ismMapTex: ismTexture(ism, 'map'),
      ringMeansBuf: resources.ringMeans,
    }),
  );
  pass.dispatchWorkgroups(ISM_MAP_RINGS);
};
