/**
 * The interstellarDust Layer: the Edenhofer 2024 dust map. Today it loads the pyramid and streams
 * its detail region; the extinction march, the fold, the glow and the UI follow (plan
 * `2026-12-06-interstellar-dust-layer.md`, Tasks 6 and 7).
 */

import { defineLayer } from '../../services/engine/layer/defineLayer';
import { interstellarDustLayerSettings } from './state/slices';
import { interstellarDustVisibility } from './visibility';
import { INTERSTELLAR_DUST_SOURCE_ROWS } from './sources/interstellarDustSourceRows';
import { create } from './create';
import { destroy } from './destroy';
import { interstellarDustRegionPlanner } from './volume/plan/interstellarDustRegionPlanner';
import { interstellarDustAssetRows } from './volume/load/interstellarDustAssetRows';

export const interstellarDustLayer = defineLayer({
  name: 'interstellarDust',
  settings: interstellarDustLayerSettings,
  visibility: interstellarDustVisibility,
  sources: INTERSTELLAR_DUST_SOURCE_ROWS,
  create,
  destroy,
  planners: (runtime) => [interstellarDustRegionPlanner(runtime)],
  passes: () => [],
  assets: interstellarDustAssetRows,
});
