/**
 * encodeAtmosphereSkyView: the sky-view LUT bake, a compute step in the prelude of
 * the frame's single encoder. The shell fragment SAMPLES this LUT; it folds in camera
 * altitude and sun direction, so it is re-packed every frame and re-baked when that
 * record moves (`dispatchSkyView` skips an unchanged one; the other LUTs bake once).
 * Prelude placement, ahead of the `foreground:0` render step, is what orders the write
 * before the read.
 *
 * ONE compute pass for the whole `atmosphereRosterPlanner` roster: the step owns a single
 * GPU-timing slot, and per-body passes would each write that slot's two query
 * indices, the last body silently deciding the report. An empty roster opens no pass,
 * so the slot stays unwritten and the panel drops the row.
 */

import type { PassState } from '../../../../../@types/engine/frame/PassState';
import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { SKY_VIEW_PARAMS_LAYOUT } from '../../data/atmosphereStructLayouts';
import { ensureAtmosphereBaked } from './ensureAtmosphereBaked';
import { dispatchSkyView } from '../dispatch/dispatchSkyView';
import type { FrameView } from '../../../../../@types/engine/frame/FrameView';
import type { ClaimTimestampWrites } from '../../../../../@types/gpu/timing/ClaimTimestampWrites';
import { atmosphereEntry } from '../../present/atmosphereEntry';
import { atmosphereRosterPlanner } from '../../present/atmosphereRosterPlanner';
import { sunZenithCos } from '../../utils/sunZenithCos';

export const encodeAtmosphereSkyView: EncodeFn<
  AtmosphereDef,
  [ctx: FrameView, state: PassState, claimTimestampWrites?: ClaimTimestampWrites]
> = (encoder, atmosphere, ctx, state, claimTimestampWrites) => {
  // Resolved from the canvas view, for the bodies some rig view draws.
  const entries = [...ctx.snapshot.plans.get(atmosphereRosterPlanner)].flatMap(
    (bodyId) => atmosphereEntry(bodyId, ctx, state) ?? [],
  );
  if (entries.length === 0) return;
  // Before the pass opens: a bake is two passes of its own on this encoder.
  for (const { body } of entries) ensureAtmosphereBaked(encoder, atmosphere, body.id);

  const pass = encoder.beginComputePass({
    label: 'atmosphere-skyview-pass',
    // Claimed only past the gate: a slot claimed on a frame that opens no pass reports stale ticks.
    ...(claimTimestampWrites?.() ?? {}),
  });
  for (const { body, params, camLocal, sunLocal } of entries) {
    const radius = Math.hypot(camLocal[0], camLocal[1], camLocal[2]);
    // Written VERBATIM into the scratch; a mis-pack mis-indexes the LUT silently.
    writeUniforms(SKY_VIEW_PARAMS_LAYOUT, atmosphere.resources.skyViewScratch, {
      viewHeightKm: radius * params.atmosphereTopKm,
      sunZenithCos: sunZenithCos(camLocal, sunLocal),
      twilightSoftness: params.twilightSoftness,
      twilightIntensity: params.twilightIntensity,
    });
    dispatchSkyView(pass, atmosphere, body.id, atmosphere.resources.skyViewScratch);
  }
  pass.end();
};
