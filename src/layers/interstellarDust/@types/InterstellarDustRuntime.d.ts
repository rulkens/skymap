/**
 * The dust Layer's runtime: the pyramid's slot, the detail region host, the extinction march, the
 * glow and their shared jitter mask. The slot owns the pyramid texture and its renderers borrow
 * `current()`. The region host lends its one texture to both the extinction march and the glow.
 */

import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { VolumePyramidRequest } from '../../../@types/data/volume/VolumePyramidRequest';
import type { DetailRegionHost } from '../../../@types/loading/volume/detailRegion/DetailRegionHost';
import type { DustVolume } from '../volume/@types/DustVolume';
import type { DustExtinctionRenderer } from '../extinction/@types/DustExtinctionRenderer';
import type { DustGlow } from '../glow/@types/DustGlow';
import type { InterstellarDustFieldId } from './InterstellarDustFieldId';

export type InterstellarDustRuntime = {
  readonly volume: AssetSlot<DustVolume, VolumePyramidRequest>;
  readonly regions: DetailRegionHost<InterstellarDustFieldId>;
  readonly extinction: DustExtinctionRenderer;
  readonly glow: DustGlow;
  /** Bound by both marches from creation, zero until `jitterMaskSlot` commits; the Layer frees it. */
  readonly jitterMask: GPUTexture;
  readonly jitterMaskSlot: AssetSlot<ArrayBuffer, void>;
};
