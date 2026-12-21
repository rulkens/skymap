/**
 * The density family's whole runtime: one renderer holding every cube and the jitter mask it binds,
 * its additive upsample, the mask's slot, one slot per source row, and the pyramid fields' detail regions.
 * Non-null throughout: `create` builds all of it before returning.
 */

import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GpuVolume } from '../../../@types/rendering/GpuVolume';
import type { CosmicWebDensityFieldId } from './CosmicWebDensityFieldId';
import type { UpsampleRenderer } from '../../../@types/rendering/UpsampleRenderer';
import type { VolumeFieldRenderer } from '../../../services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';
import type { VolumeLevelsRenderer } from '../../../services/gpu/renderers/volumeField/@types/VolumeLevelsRenderer';
import type { CosmicWebDensityReq } from '../densityCubes/@types/CosmicWebDensityReq';
import type { DetailRegionHost } from '../../../@types/loading/volume/detailRegion/DetailRegionHost';

export type CosmicWebDensityRuntime = {
  readonly renderer: VolumeFieldRenderer;
  /** The LEVELS debug twins: compiled only once a pass declares them. */
  readonly levels: VolumeLevelsRenderer;
  readonly upsample: UpsampleRenderer;
  readonly jitterMaskSlot: AssetSlot<ArrayBuffer, void>;
  readonly slots: Readonly<
    Record<CosmicWebDensityFieldId, AssetSlot<GpuVolume, CosmicWebDensityReq>>
  >;
  readonly regions: DetailRegionHost<CosmicWebDensityFieldId>;
  /** The region textures attached now, which `regions` owns; the march reads them, nothing else holds one. */
  readonly regionTextures: Map<CosmicWebDensityFieldId, GPUTexture>;
};
