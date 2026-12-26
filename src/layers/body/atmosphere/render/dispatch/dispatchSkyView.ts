import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import type { SkyViewParamValues } from '../../@types/SkyViewParamValues';
import { SKY_VIEW_PARAMS_LAYOUT } from '../../data/atmosphereStructLayouts.constants';
import { LUT_WORKGROUP_SIZE } from '../../../../../data/atmosphere/atmosphereLut.constants';
import { SKY_VIEW_SUN_ZENITH_EPSILON } from '../../data/skyViewSunZenithEpsilon.constants';
import { SKY_VIEW_LAYOUT } from '../layouts/skyViewLayout';

/**
 * Regenerates body `bodyId`'s sky-view LUT (the sky colour at each view angle) in the caller's
 * open compute pass. Skipped while `params` match the ones the LUT was last baked from (the sun zenith within a tolerance); a body not baked yet draws nothing.
 */
export const dispatchSkyView: DispatchFn<
  AtmosphereDef,
  [bodyId: string, params: SkyViewParamValues]
> = (pass, atmosphere, bodyId, params) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  writeUniformBuffer(device, body.skyViewParams, SKY_VIEW_PARAMS_LAYOUT, params);
  const baked = body.skyViewRecord;
  // The bake is a pure function of this record, so a matching one would redraw the same table.
  // Only the sun zenith gets a tolerance, measured from the last bake: the live clock drifts it
  // every frame, and slow drift must still re-bake.
  // `baked` is single precision, so the new values are rounded the same way before the compare.
  if (
    Math.fround(params.viewHeightKm) === baked[0] &&
    Math.abs(params.sunZenithCos - baked[1]!) < SKY_VIEW_SUN_ZENITH_EPSILON &&
    Math.fround(params.twilightSoftness) === baked[2] &&
    Math.fround(params.twilightIntensity) === baked[3]
  ) {
    return;
  }
  baked.set([
    params.viewHeightKm,
    params.sunZenithCos,
    params.twilightSoftness,
    params.twilightIntensity,
  ]);
  pass.setPipeline(pipelines.skyView);
  pass.setBindGroup(
    0,
    bindGroup(device, SKY_VIEW_LAYOUT, {
      params: body.scattering,
      view: body.skyViewParams,
      transmittanceLut: body.transmittanceLut,
      multiScatterLut: body.multiScatterLut,
      lutSamp: resources.sampler,
      outTex: body.skyViewLut,
    }),
  );
  pass.dispatchWorkgroups(
    Math.ceil(body.skyViewLut.width / LUT_WORKGROUP_SIZE),
    Math.ceil(body.skyViewLut.height / LUT_WORKGROUP_SIZE),
  );
};
