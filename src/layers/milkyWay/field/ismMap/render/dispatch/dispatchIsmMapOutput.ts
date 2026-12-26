import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { DispatchFn } from '../../../../../../@types/rendering/DispatchFn';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { IsmMapDef } from '../../@types/IsmMapDef';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_CARTESIAN_SIZE } from '../../data/ismMapCartesianSize.constants';
import { ISM_MAP_DUST_BLUR_FACTOR } from '../../data/ismMapDustBlurFactor.constants';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';
import { ismTexture } from '../../resident/utils/ismTexture';
import { CARTESIAN_BAKE_LAYOUT } from '../layouts/cartesianBakeLayout';
import { DUST_BLUR_LAYOUT } from '../layouts/dustBlurLayout';

/** The two bakes off the packed map: the 8x dust low-pass, then the cartesian re-bake that reads the blur's fresh output. */
export const dispatchIsmMapOutput: DispatchFn<IsmMapDef, []> = (pass, ism) => {
  const { device, resources, pipelines } = ism;
  const map = ismTexture(ism, 'map').createView();
  const dustBlur = ismTexture(ism, 'dustBlur').createView();

  pass.setPipeline(pipelines.dustBlur);
  pass.setBindGroup(0, bindGroup(device, DUST_BLUR_LAYOUT, { srcTex: map, dstTex: dustBlur }));
  pass.dispatchWorkgroups(
    ISM_MAP_AZ / ISM_MAP_DUST_BLUR_FACTOR / 8,
    ISM_MAP_RINGS / ISM_MAP_DUST_BLUR_FACTOR / 8,
  );

  pass.setPipeline(pipelines.cartesianBake);
  pass.setBindGroup(
    0,
    bindGroup(device, CARTESIAN_BAKE_LAYOUT, {
      srcTex: map,
      blurTex: dustBlur,
      smp: resources.mapSampler,
      grid: resources.mapGrid,
      dst: ismTexture(ism, 'cartesian'),
    }),
  );
  pass.dispatchWorkgroups(ISM_MAP_CARTESIAN_SIZE / 16, ISM_MAP_CARTESIAN_SIZE / 16);
};
