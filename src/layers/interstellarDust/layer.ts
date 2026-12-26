import { defineLayer } from '../../services/engine/layer/defineLayer';
import { interstellarDustLayerSettings } from './state/slices';
import { interstellarDustVisibility } from './visibility';
import { INTERSTELLAR_DUST_SOURCE_ROWS } from './sources/interstellarDustSourceRows';
import { create } from './create';
import { destroy } from './destroy';
import { interstellarDustGlowAccumulationPlanner } from './frame';
import { interstellarDustRegionPlanner } from './volume/plan/interstellarDustRegionPlanner';
import { interstellarDustAssetRows } from './volume/load/interstellarDustAssetRows';
import { interstellarDustExtinctionPass } from './extinction/passes/interstellarDustExtinctionPass';
import { EXTINCTION_TARGET_ID } from '../../data/rendering/extinctionTarget.constants';
import { EDENHOFER_DUST_ENTRY } from './sources/edenhofer-dust';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { DUST_GLOW_TARGET_SCALE } from './glow/data/dustGlowTargetScale.constants';
import { interstellarDustGlowPass } from './glow/passes/interstellarDustGlowPass';
import { interstellarDustGlowUpsamplePass } from './glow/passes/interstellarDustGlowUpsamplePass';
import InterstellarDustSectionContainer from './controls/ui/InterstellarDustSectionContainer';
import InterstellarDustTuningSectionContainer from './controls/ui/InterstellarDustTuningSectionContainer';

/**
 * The interstellarDust Layer: the Edenhofer 2024 dust map. It loads the pyramid, streams its detail
 * region, and in its extinction view marches the `extinction` row the star consumers sample; its glow
 * and density views accumulate in the retained half-res `dust-glow` row instead, and nothing dims.
 * One SettingsPanel section and one DebugPanel section.
 */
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
      scale: (s) => s.settings.interstellarDust.extinction.scale,
      // Code 0 is τ = 0: a texel no ray reaches dims nothing.
      clearValue: { r: 0, g: 0, b: 0, a: 0 },
      // Held in the extinction view while the pyramid is: its slot loads only while the Layer is on
      // and the camera near its band, and the march draws only while it is committed.
      allocateWhen: (s) =>
        s.settings.interstellarDust.view === 'extinction' &&
        s.slotsByKey.get(EDENHOFER_DUST_ENTRY.id)?.committed() != null,
    },
    {
      id: 'dust-glow',
      format: HDR_TARGET_FORMAT,
      depth: null,
      scale: DUST_GLOW_TARGET_SCALE,
      clearValue: { r: 0, g: 0, b: 0, a: 0 },
      // The running mean lives in the target across frames, one texture per view. A retained row
      // takes no `allocateWhen`, so it is held in the extinction view too.
      retained: true,
    },
  ],
  create,
  destroy,
  planners: (runtime) => [
    interstellarDustRegionPlanner(runtime),
    interstellarDustGlowAccumulationPlanner(runtime),
  ],
  // A typed handle onto the accumulation planner's result above (the store keys by planner name).
  passes: (runtime) => [
    interstellarDustExtinctionPass(runtime),
    interstellarDustGlowPass(runtime, interstellarDustGlowAccumulationPlanner(runtime)),
    interstellarDustGlowUpsamplePass(runtime),
  ],
  assets: interstellarDustAssetRows,
  ui: [
    { slot: 'main', content: InterstellarDustSectionContainer, title: 'Interstellar dust' },
    { slot: 'debug', content: InterstellarDustTuningSectionContainer },
  ],
});
