import type { DispatchFn } from '../../../../../@types/rendering/DispatchFn';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { LUT_WORKGROUP_SIZE } from '../../data/lutSizes';
import { SKY_VIEW_SUN_ZENITH_EPSILON } from '../../data/skyViewSunZenithEpsilon';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';

/**
 * Regenerate body `bodyId`'s sky-view LUT into its own texture as one dispatch in the CALLER's
 * open compute pass (so the whole bake bills one GPU-timing slot). `record` is the 16-byte
 * `SkyViewParams`: viewHeightKm (camera radius in km, equal to |camPosLocal| x atmosphereTopKm),
 * sunZenithCos, twilightSoftness, twilightIntensity. It is written to the body's buffer
 * first; the dispatch is skipped when the record matches the one this body's current LUT
 * texture was baked from (sun zenith within a tolerance, the rest exactly).
 */
export const dispatchSkyView: DispatchFn<AtmosphereDef, [bodyId: string, record: Float32Array]> = (
  pass,
  atmosphere,
  bodyId,
  record,
) => {
  const { device, pipelines, resources } = atmosphere;
  // Per-body params buffer and LUT make sharing the caller's pass hazard-free.
  const bundle = ensureAtmosphereBundle(atmosphere, bodyId);
  device.queue.writeBuffer(bundle.skyViewParamsBuffer, 0, record);
  // The bake is a pure function of this record and the texture (its other inputs are baked
  // once), so a matching record would redraw the same table. Only sun zenith gets a
  // tolerance: the live clock drifts it every frame. It is measured from the last BAKE, so
  // slow drift still re-bakes.
  const baked = bundle.skyViewBaked;
  if (
    baked?.texture === bundle.skyViewTex &&
    record[0] === baked.record[0] &&
    Math.abs(record[1]! - baked.record[1]!) < SKY_VIEW_SUN_ZENITH_EPSILON &&
    record[2] === baked.record[2] &&
    record[3] === baked.record[3]
  ) {
    return;
  }
  if (baked?.texture === bundle.skyViewTex) baked.record.set(record);
  else bundle.skyViewBaked = { texture: bundle.skyViewTex, record: record.slice() };
  pass.setPipeline(pipelines.skyView);
  pass.setBindGroup(0, bundle.skyViewBindGroup);
  pass.dispatchWorkgroups(
    Math.ceil(resources.skyViewLut.size[0] / LUT_WORKGROUP_SIZE),
    Math.ceil(resources.skyViewLut.size[1] / LUT_WORKGROUP_SIZE),
  );
};
