import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { AuroraFacts } from './@types/AuroraFacts';
import type { AuroraRuntime } from './@types/AuroraRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createJitterMaskSlot } from '../../services/loading/createJitterMaskSlot';
import { createAdditiveUpsampleRenderer } from '../../services/gpu/renderers/upsample/render/additiveUpsampleRenderer';
import type { BandHolder } from './band/@types/BandHolder';
import { createAuroraBandSlot } from './band/load/createAuroraBandSlot';
import { createBandPreviewRenderer } from './band/render/bandPreviewRenderer';
import { createBandBakeRenderer } from './bandBake/render/bandBakeRenderer';
import { bakeAuroraBand } from './bandBake/render/jobs/bakeAuroraBand';
import { CURTAIN_FLIPBOOK } from './curtains/data/curtainFlipbook.constants';
import { createAuroraRenderer } from './curtains/render/auroraRenderer';
import { bakeEarthTransmittance } from './curtains/render/jobs/bakeEarthTransmittance';
import { uploadCurtainFlipbook } from './curtains/render/jobs/uploadCurtainFlipbook';
import { bytesOfBase64 } from '../../utils/data/bytesOfBase64';
import { OVATION_OVAL_BASE64 } from './oval/data/ovationOvalBase64.constants';
import { meanBandActivity } from './oval/utils/meanBandActivity';
import { ovalBandTable } from './oval/utils/ovalBandTable';

/**
 * Builds the curtain raymarcher with its two tables filled, the slots that fill its jitter mask
 * and bake its band pattern on the GPU, the additive upsample and the band's debug preview; every
 * draw goes into the HDR format. The band slot's progress is published as facts, so the debug
 * panel can show a bake running.
 */
export async function create(deps: LayerCoreDeps<AuroraFacts>): Promise<AuroraRuntime> {
  const { device } = deps.ctx;
  const options = { targetFormat: HDR_TARGET_FORMAT };
  const oval = bytesOfBase64(OVATION_OVAL_BASE64);
  const outline = ovalBandTable(oval);
  const renderer = createAuroraRenderer(device, { ...options, oval, bandTable: outline.table });
  await Promise.all([uploadCurtainFlipbook(renderer), bakeEarthTransmittance(renderer)]);
  const bandBake = createBandBakeRenderer(device);
  const band: BandHolder = { current: null };
  const bandSlot = createAuroraBandSlot(
    (seed, signal) => bakeAuroraBand(bandBake, seed, CURTAIN_FLIPBOOK.alongKm, signal),
    band,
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
    bandBake,
    jitterMaskSlot: createJitterMaskSlot(
      device,
      renderer.resources.jitterMask,
      'aurora-jitter-mask',
    ),
    bandSlot,
    band,
    bandParams: () => deps.settings().aurora.band,
    upsample: createAdditiveUpsampleRenderer(device, options),
    preview: createBandPreviewRenderer(device, options),
    bandActivity: meanBandActivity(outline),
    ovalFrames: outline.frames,
  };
}
