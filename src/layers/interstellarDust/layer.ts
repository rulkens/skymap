/**
 * The interstellarDust Layer: the Edenhofer 2024 dust map. It loads the pyramid, streams its detail
 * region and marches the `extinction` row the star consumers sample; the glow and the UI follow
 * (plan `2026-12-06-interstellar-dust-layer.md`, Task 7).
 */

import { defineLayer } from '../../services/engine/layer/defineLayer';
import { interstellarDustLayerSettings } from './state/slices';
import { interstellarDustVisibility } from './visibility';
import { INTERSTELLAR_DUST_SOURCE_ROWS } from './sources/interstellarDustSourceRows';
import { create } from './create';
import { destroy } from './destroy';
import { interstellarDustRegionPlanner } from './volume/plan/interstellarDustRegionPlanner';
import { interstellarDustAssetRows } from './volume/load/interstellarDustAssetRows';
import { interstellarDustExtinctionPass } from './extinction/passes/interstellarDustExtinctionPass';
import { EXTINCTION_TARGET_ID } from '../../data/rendering/extinctionTarget';
import { EDENHOFER_DUST_ENTRY } from './sources/edenhofer-dust';

export const interstellarDustLayer = defineLayer({
  name: 'interstellarDust',
  settings: interstellarDustLayerSettings,
  visibility: interstellarDustVisibility,
  sources: INTERSTELLAR_DUST_SOURCE_ROWS,
  targets: [
    {
      id: EXTINCTION_TARGET_ID,
      format: 'rgba32uint',
      depth: null,
      scale: (s) => s.settings.interstellarDust.extinctionScale,
      // Code 0 is τ = 0: a texel no ray reaches dims nothing.
      clearValue: { r: 0, g: 0, b: 0, a: 0 },
      // Held while the pyramid is: its slot loads only while the Layer is on and the camera near
      // its band, and the march draws only while it is committed.
      allocateWhen: (s) => s.slotsByKey.get(EDENHOFER_DUST_ENTRY.id)?.committed() != null,
    },
  ],
  create,
  destroy,
  planners: (runtime) => [interstellarDustRegionPlanner(runtime)],
  passes: (runtime) => [interstellarDustExtinctionPass(runtime)],
  assets: interstellarDustAssetRows,
});
