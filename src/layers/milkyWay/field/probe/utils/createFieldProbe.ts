import { ready } from '../../../../../services/gpu/ready';
import type { FieldRig } from '../../stages/@types/FieldRig';
import type { FieldState } from '../../stages/@types/FieldState';
import type { FieldStageContext } from '../../stages/@types/FieldStageContext';
import { dispatchArmCloudFluxWeightSum } from '../../ismMap/render/dispatch/dispatchArmCloudFluxWeightSum';
import { dispatchArmSpurFluxWeightSum } from '../../ismMap/render/dispatch/dispatchArmSpurFluxWeightSum';
import { dispatchSurvivorSum } from '../../ismMap/render/dispatch/dispatchSurvivorSum';
import { readbackRenormScale } from '../../ismMap/render/jobs/readbackRenormScale';
import { readbackRingMeans } from '../../ismMap/render/jobs/readbackRingMeans';
import { buildArmCloudDispatchInput } from '../../placement/utils/buildArmCloudDispatchInput';
import { buildDigDispatchInput } from '../../placement/utils/buildDigDispatchInput';
import { buildDustDispatchInput } from '../../placement/utils/buildDustDispatchInput';
import { buildSpurCloudDispatchInput } from '../../placement/utils/buildSpurCloudDispatchInput';
import { readbackPlacementArmCloud } from '../../placement/render/jobs/readbackPlacementArmCloud';
import { readbackPlacementDigVeil } from '../../placement/render/jobs/readbackPlacementDigVeil';
import { readbackPlacementDust } from '../../placement/render/jobs/readbackPlacementDust';
import { readbackPlacementSpurCloud } from '../../placement/render/jobs/readbackPlacementSpurCloud';
import { drawFieldSplat } from '../../render/draw/drawFieldSplat';
import { peekFieldRecords } from '../../render/jobs/peekFieldRecords';
import { findHiiSegment } from '../../starFormation/utils/findHiiSegment';
import { fieldFrameTextures } from '../../utils/fieldFrameTextures';
import { fieldStageContext } from '../../stages/utils/fieldStageContext';
import type { GalaxyFieldProbe } from '../@types/GalaxyFieldProbe';

/**
 * The tool's debug readbacks over a live field. Each placement readback re-dispatches in an
 * encoder of its own, then reduces the renorm scale the way the live row does and reads it back.
 */
export function createFieldProbe(rig: FieldRig, state: FieldState): GalaxyFieldProbe {
  const context = (): FieldStageContext | null => fieldStageContext(rig, state);
  const reduce = (
    ctx: FieldStageContext,
    label: string,
    record: (pass: GPUComputePassEncoder) => void,
  ): void => {
    const encoder = ctx.device.createCommandEncoder({ label });
    const pass = encoder.beginComputePass({ label });
    record(pass);
    pass.end();
    ctx.device.queue.submit([encoder.finish()]);
  };
  const synced = () => {
    const value = state.input?.value;
    if (!value) throw new Error('probe: the field has not synced yet');
    return value;
  };

  return {
    peekRecords: (buffer, offset, count) => peekFieldRecords(rig.field, buffer, offset, count),

    async requestDustPlacementReadback(opts) {
      const ctx = context();
      const geometry = ctx?.input.geometry;
      const budget = ctx?.model.dustBudget.get(ctx.input);
      if (!ctx || !geometry || !budget) return null;
      const { records, mass } = await readbackPlacementDust(
        rig.placement,
        buildDustDispatchInput(ctx, geometry, budget, opts?.forceGeneratorIsFluid),
      );
      reduce(ctx, 'galaxy:placeDustDebugSurvivorSum', (pass) =>
        dispatchSurvivorSum(pass, ctx.ism, {
          massBuffer: rig.placement.resources.dustMass,
          count: budget.count,
          totalMass: budget.totalMass,
        }),
      );
      const renormScale = await readbackRenormScale(rig.ism, 'dustRenorm');
      return { count: budget.count, records, mass, renormScale };
    },

    async requestArmSpurCloudPlacementReadback() {
      const ctx = context();
      const reservation = ctx?.model.centralField.get(ctx.input).spurCloudReservation;
      if (!ctx || !ctx.input.geometry || !reservation) return null;
      const { records, fluxWeight } = await readbackPlacementSpurCloud(
        rig.placement,
        buildSpurCloudDispatchInput(ctx, ctx.input.geometry, reservation),
      );
      reduce(ctx, 'galaxy:placeArmSpurCloudDebugFluxWeightSum', (pass) =>
        dispatchArmSpurFluxWeightSum(pass, ctx.ism, {
          fluxWeightBuffer: rig.placement.resources.spurFlux,
          count: reservation.count,
        }),
      );
      const renormScale = await readbackRenormScale(rig.ism, 'spurCloudRenorm');
      return {
        count: reservation.count,
        offset: reservation.offset,
        flux: reservation.flux,
        records,
        fluxWeight,
        renormScale,
      };
    },

    async requestArmCloudPlacementReadback() {
      const ctx = context();
      const reservation = ctx?.model.centralField.get(ctx.input).armCloudReservation;
      if (!ctx || !ctx.input.geometry || !reservation) return null;
      const { records, fluxWeight } = await readbackPlacementArmCloud(
        rig.placement,
        buildArmCloudDispatchInput(ctx, ctx.input.geometry, reservation),
      );
      reduce(ctx, 'galaxy:placeArmCloudDebugFluxWeightSum', (pass) =>
        dispatchArmCloudFluxWeightSum(pass, ctx.ism, {
          fluxWeightBuffer: rig.placement.resources.armFlux,
          count: reservation.count,
        }),
      );
      const renormScale = await readbackRenormScale(rig.ism, 'armCloudRenorm');
      return {
        count: reservation.count,
        offset: reservation.offset,
        flux: reservation.flux,
        records,
        fluxWeight,
        renormScale,
      };
    },

    async requestDigVeilPlacementReadback() {
      const ctx = context();
      const budget = ctx?.model.digBudget.get(ctx.input);
      if (!ctx || !ctx.input.geometry || !budget) return null;
      const records = await readbackPlacementDigVeil(
        rig.placement,
        buildDigDispatchInput(ctx, ctx.input.geometry, budget),
      );
      return {
        count: budget.count,
        offset: findHiiSegment(ctx.model.hiiPack.get(ctx.input).segments, 'hii:dig')?.first ?? 0,
        amplitudeBase: budget.amplitudeBase,
        records,
      };
    },

    requestRingMeansReadback: () => readbackRingMeans(rig.ism),

    drawFieldRange(targets, first, count) {
      const device = rig.field.device;
      const field = ready(device, rig.field);
      const ism = ready(device, rig.ism);
      if (!field || !ism) return false;
      const encoder = device.createCommandEncoder({ label: 'galaxy:probeFieldRange' });
      const pass = encoder.beginRenderPass({
        label: 'galaxy:probeFieldRangePass',
        colorAttachments: [{ view: targets.field.view, loadOp: 'clear', storeOp: 'store' }],
      });
      drawFieldSplat(pass, field, ism, fieldFrameTextures(rig, ism, targets), count, first);
      pass.end();
      device.queue.submit([encoder.finish()]);
      return true;
    },

    get fieldCounts() {
      return state.model.fieldPack.get(synced()).counts;
    },
    get hiiSegments() {
      return state.model.hiiPack.get(synced()).segments;
    },
    get armCloudReservation() {
      return state.model.centralField.get(synced()).armCloudReservation;
    },
    get spurCloudReservation() {
      return state.model.centralField.get(synced()).spurCloudReservation;
    },
  };
}
