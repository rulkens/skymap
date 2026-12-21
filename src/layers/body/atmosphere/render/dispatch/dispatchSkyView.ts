import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { LUT_WORKGROUP_SIZE } from '../../data/lutSizes';
import { SKY_VIEW_SUN_ZENITH_EPSILON } from '../../data/skyViewSunZenithEpsilon';
import { SKY_VIEW_LAYOUT } from '../layouts/skyViewLayout';

/**
 * Regenerates body `bodyId`'s sky-view LUT (the sky colour at each view angle) in the caller's
 * open compute pass. `record` is the 16-byte `SkyViewParams`: viewHeightKm, sunZenithCos,
 * twilightSoftness, twilightIntensity. Skipped while it matches the record the LUT was last
 * baked from (the sun zenith within a tolerance); a body not baked yet draws nothing.
 */
export const dispatchSkyView: DispatchFn<AtmosphereDef, [bodyId: string, record: Float32Array]> = (
  pass,
  atmosphere,
  bodyId,
  record,
) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  device.queue.writeBuffer(body.skyViewParams, 0, record);
  const baked = body.skyViewRecord;
  // The bake is a pure function of this record, so a matching one would redraw the same table.
  // Only the sun zenith gets a tolerance, measured from the last bake: the live clock drifts it
  // every frame, and slow drift must still re-bake.
  if (
    record[0] === baked[0] &&
    Math.abs(record[1]! - baked[1]!) < SKY_VIEW_SUN_ZENITH_EPSILON &&
    record[2] === baked[2] &&
    record[3] === baked[3]
  ) {
    return;
  }
  baked.set(record);
  pass.setPipeline(pipelines.skyView);
  pass.setBindGroup(
    0,
    cachedBindGroup(
      device,
      SKY_VIEW_LAYOUT,
      body.scattering,
      body.skyViewParams,
      body.transmittanceLut,
      body.multiScatterLut,
      resources.sampler,
      body.skyViewLut,
    ),
  );
  pass.dispatchWorkgroups(
    Math.ceil(body.skyViewLut.width / LUT_WORKGROUP_SIZE),
    Math.ceil(body.skyViewLut.height / LUT_WORKGROUP_SIZE),
  );
};
