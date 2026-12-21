import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { computePipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { ATMOSPHERE_PARAMS } from '../../data/atmosphereParams';
import { encodeAtmosphereLutBake } from '../../utils/encodeAtmosphereLutBake';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';

/** Transmittance THEN multi-scatter for every body, in ONE encoder and one submit. Do NOT submit per body. */
export async function bakeAtmosphereLuts(atmosphere: Renderer<AtmosphereDef>): Promise<void> {
  const { device, specs } = atmosphere;
  const [transmittance, multiScatter] = await Promise.all([
    computePipeline(device, specs.transmittance),
    computePipeline(device, specs.multiScatter),
  ]);
  const encoder = device.createCommandEncoder({ label: 'atmosphere-startup-bake' });
  for (const bodyId of Object.keys(ATMOSPHERE_PARAMS)) {
    encodeAtmosphereLutBake(
      encoder,
      ensureAtmosphereBundle(atmosphere, bodyId),
      transmittance,
      multiScatter,
    );
  }
  device.queue.submit([encoder.finish()]);
}
