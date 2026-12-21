/** What every density slot shares: the fetcher. */

import type { Fetcher } from '../../../../packages/shared/src/@types/loading/Fetcher';
import type { GpuVolume } from '../../../@types/rendering/GpuVolume';
import type { CosmicWebDensityReq } from '../densityCubes/@types/CosmicWebDensityReq';

export type CosmicWebDensitySlotDeps = {
  readonly fetch: Fetcher<GpuVolume, CosmicWebDensityReq>;
};
