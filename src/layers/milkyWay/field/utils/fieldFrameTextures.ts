import type { Resourced } from '../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { FieldRig } from '../stages/@types/FieldRig';
import type { GalaxyFieldRenderTargets } from '../@types/GalaxyFieldRenderTargets';
import type { IsmMapDef } from '../ismMap/@types/IsmMapDef';
import { ismTexture } from '../ismMap/resident/utils/ismTexture';
import type { FieldFrameTextures } from '../render/@types/FieldFrameTextures';
import type { FieldVolumeName } from '../volumes/@types/FieldVolumeName';
import { starGrainTexture } from '../volumes/utils/starGrainTexture';
import { fieldVolumeTexture } from '../volumes/utils/fieldVolumeTexture';

/** What a view's field draws bind beyond the field's own buffers: its dust targets, the baked volumes and the ISM's cartesian bake. */
export function fieldFrameTextures(
  rig: FieldRig,
  ism: Resourced<IsmMapDef>,
  targets: GalaxyFieldRenderTargets,
): FieldFrameTextures {
  const volume = (name: FieldVolumeName): GPUTexture =>
    fieldVolumeTexture(rig.volumes, name) as GPUTexture;
  return {
    dustMap: targets.dustMap.view,
    dustTransmit: targets.dustTransmit.view,
    cartesian: ismTexture(ism, 'cartesian'),
    dustNoise: volume('dustNoise'),
    warpNoise: volume('warpNoise'),
    starGrain: starGrainTexture(rig.volumes) as GPUTexture,
  };
}
