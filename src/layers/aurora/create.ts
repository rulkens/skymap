/** create — the curtain raymarcher, the slot that bakes its band pattern on the GPU, the
 *  additive upsample and the band's debug preview; every draw goes into the HDR format. The
 *  slot's progress is published as facts so the debug panel can show a bake running. */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { AuroraFacts } from './@types/AuroraFacts';
import type { AuroraRuntime } from './@types/AuroraRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createAdditiveUpsample } from '../../services/gpu/passes/additiveUpsample';
import { createAuroraBandSlot } from './band/load/createAuroraBandSlot';
import { createBandBaker } from './band/render/createBandBaker';
import { createBandPreviewRenderer } from './band/render/createBandPreviewRenderer';
import { CURTAIN_FLIPBOOK } from './curtains/data/curtainFlipbook';
import { createAuroraRenderer } from './curtains/render/auroraRenderer';
import { OVATION_OVAL_BASE64 } from './oval/data/ovationOvalBase64';
import { meanBandActivity } from './oval/utils/meanBandActivity';
import { ovalBandTable } from './oval/utils/ovalBandTable';

export function create(deps: LayerCoreDeps<AuroraFacts>): AuroraRuntime {
  const { device } = deps.ctx;
  const oval = Uint8Array.from(atob(OVATION_OVAL_BASE64), (char) => char.charCodeAt(0));
  const outline = ovalBandTable(oval);
  const renderer = createAuroraRenderer(device, HDR_TARGET_FORMAT, oval, outline);
  const preview = createBandPreviewRenderer(device, HDR_TARGET_FORMAT);
  const bandSlot = createAuroraBandSlot(
    createBandBaker(device, CURTAIN_FLIPBOOK.alongKm),
    (band) => {
      // The preview first: the renderer frees the band it held.
      preview.setBand(band);
      renderer.setBand(band);
    },
  );
  bandSlot.subscribe((state) => {
    if (state.kind === 'loading' || state.kind === 'committing') {
      deps.publish({ bandBaking: true });
    } else if (state.kind === 'ready') {
      deps.publish({ bandBaking: false, bandBakeMs: state.loadedAtMs - bandSlot.startedAtMs()! });
    } else {
      deps.publish({ bandBaking: false });
    }
  });
  return {
    renderer,
    bandSlot,
    bandParams: () => deps.settings().aurora.band,
    upsample: createAdditiveUpsample(device, HDR_TARGET_FORMAT),
    preview,
    bandActivity: meanBandActivity(outline),
  };
}
