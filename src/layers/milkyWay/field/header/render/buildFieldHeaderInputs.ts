/**
 * buildFieldHeaderInputs — the three `FieldHeaderInput` object literals one
 * frame needs (the primary field draw, the `hii:extras` draw, and every HII
 * tier), pure arithmetic so a test can reach it without a device. The three
 * share one `camera` and mostly diverge on which lanes carry REAL values
 * versus the packer's own inert defaults.
 */
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { DustHeaderLanes } from '../../dust/@types/DustHeaderLanes';
import type { FieldTargetId } from '../../@types/FieldTargetId';
import type { FieldView } from '../../@types/FieldView';
import type { FieldHeaderInput } from '../@types/FieldHeaderInput';
import type { FieldSliceCounts } from '../../@types/FieldSliceCounts';
import type { HiiTextureLanes } from '../@types/HiiTextureLanes';
import type { HiiTier } from '../../starFormation/@types/HiiTier';
import type { YoungStarsLanes } from '../@types/YoungStarsLanes';

import { mapHiiTiers } from '../../starFormation/data/hiiTiers';
import type { FieldHeaderFrameLanes } from '../@types/FieldHeaderFrameLanes';
import type { FieldHostTuning } from '../../host/@types/FieldHostTuning';

/**
 * The lanes no `render`/`frame` value can supply — one snapshot per frame.
 * All but `youngStars` are the renderer's own state; `youngStars` the host
 * derives from the CPU-side ISM-map readback.
 */
type FieldHeaderModelLanes = {
  readonly fieldCounts: FieldSliceCounts;
  readonly dustHeaderLanes: DustHeaderLanes;
  readonly hiiCount: number;
  readonly hiiTexture: HiiTextureLanes;
  readonly youngStars: YoungStarsLanes;
  /** The consume-time renorm gate — `armCloudReservation`/`spurCloudReservation`, `null` when nothing reserved this rebuild. */
  readonly armCloudReservation: { readonly offset: number; readonly count: number } | null;
  readonly spurCloudReservation: { readonly offset: number; readonly count: number } | null;
};

type FieldHeaderInputsDeps = {
  readonly camera: FieldView;
  readonly frame: FieldHeaderFrameLanes;
  readonly render: FieldHostTuning['render'];
  readonly model: FieldHeaderModelLanes;
  /** Each target's own resolution, off its `sizePx` at `encode` time (this module never touches a texture). */
  readonly targetSizes: Readonly<Record<FieldTargetId, Vec2>>;
};

type FieldHeaderInputs = {
  readonly field: FieldHeaderInput;
  readonly hii: FieldHeaderInput;
  readonly tiers: Readonly<Record<HiiTier, FieldHeaderInput>>;
};

export function buildFieldHeaderInputs(deps: FieldHeaderInputsDeps): FieldHeaderInputs {
  const { camera, frame, render, model, targetSizes } = deps;
  const { debugViews, galaxyWeight, ismMapChannels } = render;
  const { dustSlices, starGrainFeatureScale } = frame;
  const exposure = frame.analyticExposure;

  const field: FieldHeaderInput = {
    camera,
    exposure,
    emissionCount: model.fieldCounts.emission,
    primaryCount: model.fieldCounts.primary,
    targetSizePx: targetSizes.field,
    cutFloor: frame.cutFloor,
    dust: {
      count: model.fieldCounts.dust,
      extinctionRgb: model.dustHeaderLanes.extinctionRgb,
      noise: model.dustHeaderLanes.noise,
      carve: model.dustHeaderLanes.carve,
      detail: model.dustHeaderLanes.detail,
      // VIEW-dependent, unlike every other lane in this bag.
      slices: dustSlices,
      mapHeightPx: targetSizes.dustMap[1],
    },
    debugViews,
    galaxyWeight,
    ismMapChannels,
    // ismMapPresent.wesl binds ONLY this header (createIsmMapOutput.ts's
    // presentBindGroup).
    ismMapSeeding: render.ismMapSeeding,
    // Real only on THIS header: arm/spur cloud components exist only in
    // fieldComps, never hiiComps.
    armCloudRange: model.armCloudReservation
      ? {
          start: model.armCloudReservation.offset,
          end: model.armCloudReservation.offset + model.armCloudReservation.count,
        }
      : undefined,
    spurCloudRange: model.spurCloudReservation
      ? {
          start: model.spurCloudReservation.offset,
          end: model.spurCloudReservation.offset + model.spurCloudReservation.count,
        }
      : undefined,
  };

  // `primaryCount` is packed to THIS pass's own instance count, not the
  // primary galaxy's: dustAttenuation.wesl's componentEmission gates its
  // attenuation branch on `instanceIndex < primaryCount`, true for every HII
  // sprite, so the whole tier darkens under the same dust law the disc reads.
  //
  // `dust.extinctionRgb`/`.slices` are the only two lanes componentEmission
  // reads. The rest of `dust` stays INERT: carrying the field's real
  // `dust.noise` here would silently retune hiiNoiseTerm's sampling frequency.
  const hii: FieldHeaderInput = {
    camera,
    exposure,
    emissionCount: model.hiiCount,
    primaryCount: model.hiiCount,
    targetSizePx: targetSizes.extras,
    dust: {
      count: 0,
      extinctionRgb: model.dustHeaderLanes.extinctionRgb,
      noise: { tileUnits: 1, amplitude: 0, cloudOffset: 0, contrastExp: 1 },
      carve: { carve: 0, sharpness: 0.5, stretch: 1 },
      detail: 0,
      slices: dustSlices,
      mapHeightPx: 0,
    },
    // `hiiTexture`/`youngStars`/`starGrainFeatureScale`/`starGrainWarpAmp`
    // carry REAL values only on this header (`FieldHeaderInput`).
    hiiTexture: model.hiiTexture,
    youngStars: {
      contrastGamma: model.youngStars.contrastGamma,
      invMeanNorm: model.youngStars.invMeanNorm,
      nearFadeStart: render.hiiNearFadeStart,
      nearFadeEnd: render.hiiNearFadeEnd,
    },
    starGrainFeatureScale,
    starGrainWarpAmp: render.starGrainWarpAmp,
    starGrainLodBias: render.starGrainLodBias,
    starGrainFootprintAniso: render.starGrainFootprintAniso,
    starGrainMean: render.starGrainMean,
    cutFloor: frame.cutFloor,
    debugViews,
    galaxyWeight,
    ismMapChannels,
  };

  // Every HII tier's own header: `hii` above EXCEPT `targetSizePx`. Each tier
  // has its OWN reduced target, and reusing `hii.targetSizePx` would silently
  // hand every tier's splat the extras target's resolution.
  // The young tier alone also carries the disc fade (`youngDiscFade`); at 0
  // `planFieldFrame` drops its pass, so this only ever dims a pass that runs.
  const tiers = mapHiiTiers((kind) => ({
    ...hii,
    exposure: kind === 'young' ? exposure * frame.youngDiscFade : exposure,
    targetSizePx: targetSizes[kind],
  }));

  return { field, hii, tiers };
}
