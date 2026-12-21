import type { FieldStage } from '../stages/@types/FieldStage';
import { ISM_MAP_RINGS } from '../ismMap/data/ismMapRings';
import { ISM_MAP_AMBIENT_DUST } from '../ismMap/data/ismMapAmbientDust';
import { buildDigArmEnvelopeTable } from '../dustCdf/utils/buildDigArmEnvelopeTable';
import { buildArmCloudDispatchInput } from '../placement/utils/buildArmCloudDispatchInput';
import { buildDigDispatchInput } from '../placement/utils/buildDigDispatchInput';
import { buildDustDispatchInput } from '../placement/utils/buildDustDispatchInput';
import { buildSpurCloudDispatchInput } from '../placement/utils/buildSpurCloudDispatchInput';
import { ismMapGridRadiusOrDefault } from '../ismMap/utils/ismMapGridRadiusOrDefault';
import { ISM_MAP_AZ } from '../ismMap/data/ismMapAz';
import { bakeStarGrain } from '../volumes/utils/bakeStarGrain';
import { uploadFieldComps } from '../utils/uploadFieldComps';
import { clearIsmMapOutput } from '../ismMap/utils/clearIsmMapOutput';
import { ismTexture } from '../ismMap/resident/utils/ismTexture';
import { writeIsmMapGrid } from '../ismMap/utils/writeIsmMapGrid';
import { dispatchArmCloudFluxWeightSum } from '../ismMap/render/dispatch/dispatchArmCloudFluxWeightSum';
import { dispatchArmSpurFluxWeightSum } from '../ismMap/render/dispatch/dispatchArmSpurFluxWeightSum';
import { dispatchIsmMapFluid } from '../ismMap/render/dispatch/dispatchIsmMapFluid';
import { dispatchIsmMapOutput } from '../ismMap/render/dispatch/dispatchIsmMapOutput';
import { dispatchOrientation } from '../ismMap/render/dispatch/dispatchOrientation';
import { dispatchRingMeans } from '../ismMap/render/dispatch/dispatchRingMeans';
import { dispatchSurvivorSum } from '../ismMap/render/dispatch/dispatchSurvivorSum';
import { dispatchCdfScan } from '../placement/render/dispatch/dispatchCdfScan';
import { dispatchPlaceArmCloud } from '../placement/render/dispatch/dispatchPlaceArmCloud';
import { dispatchPlaceDigVeil } from '../placement/render/dispatch/dispatchPlaceDigVeil';
import { dispatchPlaceDust } from '../placement/render/dispatch/dispatchPlaceDust';
import { dispatchPlaceSpurCloud } from '../placement/render/dispatch/dispatchPlaceSpurCloud';

/**
 * The effect half of the analytic field's dependency graph, as data: table order IS the
 * schedule; `after` proves it and supplies the re-run edge, prepended to each row's own key.
 * `ismMap` leads the two scans, so a new galaxy scans once from the final map instead of once
 * per trigger. `sync` rows run before `step` rows within a planner pass; every row gets an
 * encoder and a submit of its own, in table order, which is what lets `ismMap`'s ring means
 * (written in its submit) be read by the later scan and placement rows.
 */
export const GALAXY_FIELD_STAGES: readonly FieldStage[] = [
  {
    name: 'ismMap',
    phase: 'sync',
    after: [],
    // No `arms.widthScale`, though the forcing field bakes against the ridge it sizes: this
    // rebuild is N compute dispatches, so keying on it would make an arm-width drag pay them per
    // frame. Deliberately left stale until `ismMap` itself moves.
    key: (ctx) => [
      ctx.input.geometry,
      ctx.input.fieldTuning.ismMap,
      ctx.input.fieldTuning.ismMapFluid,
      ctx.input.seed,
    ],
    run: ({ ism, input }, encoder) => {
      const { geometry, fieldTuning, seed } = input;
      const grid = ismMapGridRadiusOrDefault(geometry);
      writeIsmMapGrid(ism, grid);
      if (
        !geometry ||
        fieldTuning.ismMap.generator === 'none' ||
        fieldTuning.ismMapFluid.steps <= 0
      ) {
        // No generator (or no galaxy yet): leave nothing stale for the ismMap view to show.
        clearIsmMapOutput(ism);
      } else {
        const pass = encoder.beginComputePass({ label: 'galaxy:ismMapFluidRebuild' });
        dispatchIsmMapFluid(pass, ism, { geometry, tuning: fieldTuning, seed, grid });
        dispatchIsmMapOutput(pass, ism);
        pass.end();
      }
      if (fieldTuning.ismMap.generator === 'fluid') {
        const pass = encoder.beginComputePass({ label: 'galaxy:ismMapRingMeans' });
        dispatchRingMeans(pass, ism);
        pass.end();
      }
      // Both exits report, the cleared one too, so the CPU copy reflects the cleared texture
      // rather than an earlier galaxy's map.
      return { ismMapGrid: grid };
    },
  },
  {
    name: 'scan:dust',
    phase: 'sync',
    after: ['ismMap'],
    // No `geometry` of its own: the map token already moves on one, and `dustPlacementCap` is
    // the only `dust` lane the scan reads.
    key: (ctx) => [ctx.input.fieldTuning.dust.cloud.dustPlacementCap, ctx.input.fieldTuning.ismMap],
    run: ({ ism, placement, input }, encoder) => {
      if (!input.geometry || input.fieldTuning.ismMap.generator !== 'fluid') return;
      const grid = ismMapGridRadiusOrDefault(input.geometry);
      const pass = encoder.beginComputePass({ label: 'galaxy:ismMapDustCdfScan' });
      // `ringCap` reproduces dustParticleCloud.ts's ring-mean-normalised, capped placement density.
      dispatchCdfScan(pass, placement, {
        key: 'dust',
        ismMapTexture: ismTexture(ism, 'map'),
        grid: { rings: ISM_MAP_RINGS, az: ISM_MAP_AZ, rMin: grid.rMin, rMax: grid.rMax },
        weights: {
          kind: 'channel',
          channelWeights: { gas: 0, stars: 0, activity: 0, dust: 1 },
          ringCap: input.fieldTuning.dust.cloud.dustPlacementCap ?? 0,
        },
        ringMeansBuffer: ism.resources.ringMeans,
      });
      pass.end();
    },
  },
  {
    name: 'scan:dig',
    phase: 'sync',
    after: ['ismMap'],
    // `arms.widthScale` because `buildDigArmEnvelopeTable` sizes its cross-arm sigma from it, the
    // only part of `arms` this row reads.
    key: (ctx) => [
      ctx.input.fieldTuning.hii.dig,
      ctx.input.fieldTuning.arms.widthScale,
      ctx.input.fieldTuning.ismMap,
      ctx.input.geometry,
    ],
    run: ({ ism, placement, input }, encoder) => {
      const geo = input.geometry;
      if (!geo || input.fieldTuning.ismMap.generator !== 'fluid') return;
      const grid = ismMapGridRadiusOrDefault(geo);
      // Clamped here, at the packing call site: the CPU original clamps to [0, 1] before building
      // the envelope, and the scan shader trusts whatever `armBias` it is handed.
      const armBias = Math.min(1, Math.max(0, input.fieldTuning.hii.dig?.armBias ?? 0));
      const pass = encoder.beginComputePass({ label: 'galaxy:ismMapDigCdfScan' });
      dispatchCdfScan(pass, placement, {
        key: 'dig',
        ismMapTexture: ismTexture(ism, 'map'),
        grid: { rings: ISM_MAP_RINGS, az: ISM_MAP_AZ, rMin: grid.rMin, rMax: grid.rMax },
        weights: {
          kind: 'armBiased',
          // DIG's own CDF weights the map's `activity` channel alone.
          channelWeights: { gas: 0, stars: 0, activity: 1, dust: 0 },
          armBias,
          armCount: geo.arms.length,
          envelope: buildDigArmEnvelopeTable(geo, input.fieldTuning, {
            rings: ISM_MAP_RINGS,
            rMin: grid.rMin,
            rMax: grid.rMax,
          }),
        },
        ringMeansBuffer: ism.resources.ringMeans,
      });
      pass.end();
    },
  },
  {
    name: 'upload:field',
    phase: 'sync',
    after: [],
    key: (ctx) => [ctx.model.fieldPack.get(ctx.input)],
    run: (ctx) => {
      uploadFieldComps(
        ctx,
        ctx.field.resources.fieldComps,
        ctx.model.fieldPack.get(ctx.input).packed,
      );
    },
  },
  {
    name: 'upload:hii',
    phase: 'sync',
    after: [],
    key: (ctx) => [ctx.model.hiiPack.get(ctx.input)],
    run: (ctx) => {
      uploadFieldComps(ctx, ctx.field.resources.hiiComps, ctx.model.hiiPack.get(ctx.input).packed);
    },
  },
  {
    name: 'bake:starGrain',
    phase: 'sync',
    after: [],
    // The lane `hiiTextureLanes` packs for the shells and DIG noise: one contrast knob serves the
    // whole HII tier, and the grain's is baked into the volume rather than read per fragment.
    key: (ctx) => [ctx.input.fieldTuning.hii.shells.textureContrast ?? 1],
    // Submits its own encoder (to free the scratch after it); the runner's stays empty.
    run: (ctx) => bakeStarGrain(ctx.volumes, ctx.input.fieldTuning.hii.shells.textureContrast ?? 1),
  },
  {
    name: 'orientation:tex',
    phase: 'step',
    after: ['ismMap'],
    // Two independent consumers, the debug overlay and dust placement, each reading the
    // orientation texture on the GPU, so either alone is worth the six dispatches. No readback
    // needed first: the map texture is zero-initialised, so dispatching before `ismMap` has ever
    // populated it is safe.
    wanted: (ctx) =>
      ctx.input.orientationViewWanted || ctx.input.fieldTuning.ismMap.generator !== 'none',
    key: (ctx) => [ctx.input.sigmaDerivTexels, ctx.input.sigmaIntegTexels, ctx.input.geometry],
    run: ({ ism, input }, encoder) => {
      // gasFloor=1 when the generator is off: the map is a cleared blank, and the field shader's
      // pedestal derives its zero-gradient invariant from gasProfile(r) collapsing to a flat 1.0;
      // a real gasFloor would subtract a non-flat pedestal from blank data and paint a fake radial
      // gradient. gasScaleLength must still be finite, though algebraically unused then.
      const pedestal =
        input.fieldTuning.ismMap.generator === 'fluid'
          ? input.fieldTuning.ismMapFluid
          : { gasFloor: 1, gasScaleLength: 1 };
      const pass = encoder.beginComputePass({ label: 'galaxy:ismMapOrientationPass' });
      dispatchOrientation(pass, ism, {
        grid: ismMapGridRadiusOrDefault(input.geometry),
        sigmaDerivTexels: input.sigmaDerivTexels,
        sigmaIntegTexels: input.sigmaIntegTexels,
        gasFloor: pedestal.gasFloor,
        gasScaleLength: pedestal.gasScaleLength,
        ambient: ISM_MAP_AMBIENT_DUST,
      });
      pass.end();
    },
  },
  {
    name: 'orientation:data',
    phase: 'step',
    after: ['orientation:tex'],
    // The CPU copy of the orientation field is diagnostics-only; a disabled generator has
    // nothing coherent to report either. Records nothing on the GPU: it names the grid to read.
    wanted: (ctx) => ctx.input.fieldTuning.ismMap.generator !== 'none',
    key: () => [],
    run: ({ input }) => ({ orientationGrid: ismMapGridRadiusOrDefault(input.geometry) }),
  },
  {
    name: 'place:dust',
    phase: 'step',
    after: ['orientation:tex', 'scan:dust', 'upload:field'],
    wanted: (ctx) => ctx.model.dustBudget.get(ctx.input) !== null,
    key: (ctx) => [
      ctx.model.dustBudget.get(ctx.input),
      ctx.input.seed,
      ctx.input.fieldTuning.ismMap.generator,
    ],
    run: (ctx, encoder) => {
      const geo = ctx.input.geometry;
      const budget = ctx.model.dustBudget.get(ctx.input);
      if (!geo || !budget) return;
      const place = encoder.beginComputePass({ label: 'galaxy:placeDust' });
      dispatchPlaceDust(place, ctx.placement, buildDustDispatchInput(ctx, geo, budget));
      place.end();
      // Survivor sum and Larson renorm in the SAME submit, right after the dispatch: cross-pass
      // ordering within one submit lets it read this placement's masses fresh, with no readback.
      const sum = encoder.beginComputePass({ label: 'galaxy:survivorSum' });
      dispatchSurvivorSum(sum, ctx.ism, {
        massBuffer: ctx.placement.resources.dustMass,
        count: budget.count,
        totalMass: budget.totalMass,
      });
      sum.end();
    },
  },
  {
    name: 'place:spur',
    phase: 'step',
    after: ['upload:field'],
    wanted: (ctx) => ctx.model.centralField.get(ctx.input).spurCloudReservation !== null,
    key: (ctx) => [
      ctx.model.centralField.get(ctx.input),
      ctx.input.seed,
      ctx.input.fieldTuning.arms,
    ],
    run: (ctx, encoder) => {
      const geo = ctx.input.geometry;
      const reservation = ctx.model.centralField.get(ctx.input).spurCloudReservation;
      if (!geo || !reservation) return;
      const place = encoder.beginComputePass({ label: 'galaxy:placeArmSpurCloud' });
      dispatchPlaceSpurCloud(
        place,
        ctx.placement,
        buildSpurCloudDispatchInput(ctx, geo, reservation),
      );
      place.end();
      const sum = encoder.beginComputePass({ label: 'galaxy:armSpurFluxWeightSum' });
      dispatchArmSpurFluxWeightSum(sum, ctx.ism, {
        fluxWeightBuffer: ctx.placement.resources.spurFlux,
        count: reservation.count,
      });
      sum.end();
    },
  },
  {
    name: 'place:arm',
    phase: 'step',
    after: ['upload:field'],
    wanted: (ctx) => ctx.model.centralField.get(ctx.input).armCloudReservation !== null,
    key: (ctx) => [
      ctx.model.centralField.get(ctx.input),
      ctx.input.seed,
      ctx.input.fieldTuning.arms,
    ],
    run: (ctx, encoder) => {
      const geo = ctx.input.geometry;
      const reservation = ctx.model.centralField.get(ctx.input).armCloudReservation;
      if (!geo || !reservation) return;
      const place = encoder.beginComputePass({ label: 'galaxy:placeArmCloud' });
      dispatchPlaceArmCloud(
        place,
        ctx.placement,
        buildArmCloudDispatchInput(ctx, geo, reservation),
      );
      place.end();
      const sum = encoder.beginComputePass({ label: 'galaxy:armCloudFluxWeightSum' });
      dispatchArmCloudFluxWeightSum(sum, ctx.ism, {
        fluxWeightBuffer: ctx.placement.resources.armFlux,
        count: reservation.count,
      });
      sum.end();
    },
  },
  {
    name: 'place:dig',
    phase: 'step',
    after: ['scan:dig', 'upload:hii'],
    wanted: (ctx) => ctx.model.digBudget.get(ctx.input) !== null,
    // `hiiPack` is redundant with the `upload:hii` edge as the table stands (that row keys on
    // exactly this node and has no `wanted`). Declared anyway: this dispatch writes at the segment
    // table's `hii:dig` offset, so a `wanted` added to `upload:hii` later must not leave the DIG
    // span silently misaddressed.
    key: (ctx) => [
      ctx.model.digBudget.get(ctx.input),
      ctx.model.hiiPack.get(ctx.input),
      ctx.input.seed,
      ctx.input.fieldTuning.ismMap.generator,
    ],
    run: (ctx, encoder) => {
      const geo = ctx.input.geometry;
      const budget = ctx.model.digBudget.get(ctx.input);
      if (!geo || !budget) return;
      const pass = encoder.beginComputePass({ label: 'galaxy:placeDigVeil' });
      dispatchPlaceDigVeil(pass, ctx.placement, buildDigDispatchInput(ctx, geo, budget));
      pass.end();
    },
  },
];
