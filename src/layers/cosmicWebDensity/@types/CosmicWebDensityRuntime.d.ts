/**
 * The density family's whole runtime: one renderer holding every cube, its additive upsample, one
 * slot per source row, and the pyramid fields' detail regions.
 * Non-null throughout: `create` builds all of it before returning.
 */

import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GpuVolume } from '../../../@types/rendering/GpuVolume';
import type { CosmicWebDensityFieldId } from './CosmicWebDensityFieldId';
import type { AdditiveUpsample } from '../../../@types/rendering/AdditiveUpsample';
import type { VolumeFieldRenderer } from '../../../@types/rendering/VolumeFieldRenderer';
import type { CosmicWebDensityReq } from '../densityCubes/@types/CosmicWebDensityReq';
import type { DetailRegionHost } from '../detailRegion/@types/DetailRegionHost';

export type CosmicWebDensityRuntime = {
  readonly renderer: VolumeFieldRenderer<CosmicWebDensityFieldId>;
  readonly upsample: AdditiveUpsample;
  readonly slots: Readonly<
    Record<CosmicWebDensityFieldId, AssetSlot<GpuVolume, CosmicWebDensityReq>>
  >;
  readonly regions: DetailRegionHost;
};
