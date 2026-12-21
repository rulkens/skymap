import type { Ready } from '../../../../@types/rendering/Ready';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import { encodeAtmosphereLutBake } from './encodeAtmosphereLutBake';
import { ensureAtmosphereBundle } from './bundle/ensureAtmosphereBundle';

/**
 * Encode body `bodyId`'s transmittance and multi-scatter bakes the first time it is called
 * for that body, and nothing after. Every encode that reads the body's LUTs calls it FIRST on
 * its own encoder, before any pass it opens: pass order supplies the barrier, so the LUTs are
 * valid the same frame and no fallback is drawn. Only bodies an encode asks for are ever baked.
 */
export function ensureAtmosphereBaked(
  encoder: GPUCommandEncoder,
  atmosphere: Ready<AtmosphereDef>,
  bodyId: string,
): void {
  const bundle = ensureAtmosphereBundle(atmosphere, bodyId);
  if (bundle.baked) return;
  bundle.baked = true;
  encodeAtmosphereLutBake(
    encoder,
    bundle,
    atmosphere.pipelines.transmittance,
    atmosphere.pipelines.multiScatter,
  );
}
