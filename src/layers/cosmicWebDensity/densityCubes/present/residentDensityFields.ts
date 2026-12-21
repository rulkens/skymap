import type { VolumeFieldResident } from '../../../../@types/rendering/VolumeFieldResident';
import type { CosmicWebDensityFieldId } from '../../@types/CosmicWebDensityFieldId';
import type { CosmicWebDensityRuntime } from '../../@types/CosmicWebDensityRuntime';
import { COSMIC_WEB_DENSITY_SOURCE_ROWS } from '../../sources/cosmicWebDensitySourceRows';

/** The density fields whose volume has loaded, each with its row's fixed look and its region texture. */
export function residentDensityFields(
  runtime: CosmicWebDensityRuntime,
): VolumeFieldResident<CosmicWebDensityFieldId>[] {
  const resident: VolumeFieldResident<CosmicWebDensityFieldId>[] = [];
  for (const row of COSMIC_WEB_DENSITY_SOURCE_ROWS) {
    const volume = runtime.slots[row.id].current();
    if (volume === null) continue;
    resident.push({
      id: row.id,
      volume,
      contrastCenter: row.contrastCenter,
      envelope: row.envelope,
      region: runtime.regionTextures.get(row.id) ?? null,
    });
  }
  return resident;
}
