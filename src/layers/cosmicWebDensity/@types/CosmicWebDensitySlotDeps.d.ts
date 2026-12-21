/** What every density slot shares: the one renderer and the fetcher. */

import type { Fetcher } from '../../../../packages/shared/src/@types/loading/Fetcher';
import type { GpuVolume } from '../../../@types/rendering/GpuVolume';
import type { VolumeFieldRenderer } from '../../../services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';
import type { CosmicWebDensityReq } from '../densityCubes/@types/CosmicWebDensityReq';

export type CosmicWebDensitySlotDeps = {
  readonly renderer: VolumeFieldRenderer;
  readonly fetch: Fetcher<GpuVolume, CosmicWebDensityReq>;
};
