import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { encodeAtmosphereLutBake } from '../../utils/encodeAtmosphereLutBake';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';

/**
 * Encode body `bodyId`'s transmittance and multi-scatter bakes the first time it is called
 * for that body, and nothing after. Every encode that reads the body's LUTs calls it FIRST on
 * its own encoder, before any pass it opens: pass order supplies the barrier, so the LUTs are
 * valid the same frame and no fallback is drawn. Only bodies an encode asks for are ever baked.
 */
export const ensureAtmosphereBaked: EncodeFn<AtmosphereDef, [bodyId: string]> = (encoder, atmosphere, bodyId) => {
  const bundle = ensureAtmosphereBundle(atmosphere, bodyId);
  if (bundle.baked) return;
  bundle.baked = true;
  encodeAtmosphereLutBake(
    encoder,
    bundle,
    atmosphere.pipelines.transmittance,
    atmosphere.pipelines.multiScatter,
  );
};
