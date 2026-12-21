import type { AssetSlot } from '../../../../packages/shared/src/@types/loading/AssetSlot';
import type { VolumePyramidRequest } from '../../../@types/data/volume/VolumePyramidRequest';
import type { DetailRegionHost } from '../../../@types/loading/volume/detailRegion/DetailRegionHost';
import type { UpsampleRenderer } from '../../../@types/rendering/UpsampleRenderer';
import type { VolumeFieldRenderer } from '../../../services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';
import type { VolumeLevelsRenderer } from '../../../services/gpu/renderers/volumeField/@types/VolumeLevelsRenderer';
import type { DustVolume } from '../volume/@types/DustVolume';
import type { DustExtinctionRenderer } from '../extinction/@types/DustExtinctionRenderer';
import type { InterstellarDustFieldId } from './InterstellarDustFieldId';

/**
 * The dust Layer's runtime: the pyramid's slot, the detail region host, the extinction march, the
 * glow's volume renderer (which also owns the one jitter mask, filled by `jitterMaskSlot`) and its
 * upsample. The slot owns the pyramid's textures; both renderers read `committed()` per frame.
 * The region host lends its one texture to both marches through `regionTextures`.
 */
export type InterstellarDustRuntime = {
  readonly volume: AssetSlot<DustVolume, VolumePyramidRequest>;
  readonly regions: DetailRegionHost<InterstellarDustFieldId>;
  /** The region textures attached now, which `regions` owns; both marches read them, nothing else holds one. */
  readonly regionTextures: Map<InterstellarDustFieldId, GPUTexture>;
  readonly extinction: DustExtinctionRenderer;
  /** The glow and density views' march; its `resources.jitterMask` is zero until `jitterMaskSlot` commits. */
  readonly renderer: VolumeFieldRenderer;
  /** The scalar-volume pass row asks for it; the dust has no LEVELS control, so it never draws. */
  readonly levels: VolumeLevelsRenderer;
  readonly upsample: UpsampleRenderer;
  readonly jitterMaskSlot: AssetSlot<ArrayBuffer, void>;
};
