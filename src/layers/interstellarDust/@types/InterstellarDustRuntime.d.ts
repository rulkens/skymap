/**
 * The dust Layer's runtime: the pyramid's slot and the detail region host. The slot owns the
 * pyramid texture and its renderers borrow `current()`. The region lends its texture to every
 * entry of `regionSinks`, so the extinction march and the glow share one streamed region.
 */

import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { GpuVolume } from '../../../@types/rendering/GpuVolume';
import type { VolumePyramidRequest } from '../../../@types/data/volume/VolumePyramidRequest';
import type { DetailRegionHost } from '../../../@types/loading/volume/detailRegion/DetailRegionHost';
import type { InterstellarDustFieldId } from './InterstellarDustFieldId';

export type InterstellarDustRuntime = {
  readonly volume: AssetSlot<GpuVolume, VolumePyramidRequest>;
  readonly regions: DetailRegionHost<InterstellarDustFieldId>;
  /** Each renderer that reads the region pushes its `attachRegion` here from `create`. */
  readonly regionSinks: ((texture: GPUTexture | null) => void)[];
};
