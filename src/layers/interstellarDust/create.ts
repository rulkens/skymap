/**
 * create — the pyramid slot, then the detail region host. The region lends its texture to every
 * `regionSinks` entry, read at attach time, so the renderers that read it (the extinction march,
 * the glow) push their sinks after this. No fade is driven here: the asset row's `gates` does it.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { InterstellarDustFieldId } from './@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from './@types/InterstellarDustRuntime';
import { createDetailRegionHost } from '../../services/loading/volume/detailRegion/load/createDetailRegionHost';
import { INTERSTELLAR_DUST_SOURCE_ROWS } from './sources/interstellarDustSourceRows';
import { createDustVolumeSlot } from './volume/load/createDustVolumeSlot';

export function create(deps: LayerCoreDeps): InterstellarDustRuntime {
  const regionSinks: InterstellarDustRuntime['regionSinks'] = [];
  return {
    volume: createDustVolumeSlot(deps.ctx.device),
    regions: createDetailRegionHost<InterstellarDustFieldId>({
      device: deps.ctx.device,
      requestRender: deps.requestRender,
      rows: INTERSTELLAR_DUST_SOURCE_ROWS,
      attachOf: () => (texture) => {
        for (const sink of regionSinks) sink(texture);
      },
    }),
    regionSinks,
  };
}
