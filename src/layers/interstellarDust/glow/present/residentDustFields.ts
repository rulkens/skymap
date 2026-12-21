import type { VolumeFieldResident } from '../../../../@types/rendering/VolumeFieldResident';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { EDENHOFER_DUST_ENTRY } from '../../sources/edenhofer-dust';
import { dustGlowVolume } from './dustGlowVolume';

/** The dust field once its pyramid is committed, with the row's fixed look and its region texture. */
export function residentDustFields(
  runtime: InterstellarDustRuntime,
): VolumeFieldResident<InterstellarDustFieldId>[] {
  const committed = runtime.volume.committed();
  if (committed === null) return [];
  const volume = committed.value;
  return [
    {
      id: EDENHOFER_DUST_ENTRY.id,
      volume: dustGlowVolume(volume),
      contrastCenter: EDENHOFER_DUST_ENTRY.contrastCenter,
      envelope: EDENHOFER_DUST_ENTRY.envelope,
      region: runtime.regionTextures.get(EDENHOFER_DUST_ENTRY.id) ?? null,
    },
  ];
}
