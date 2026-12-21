import type { Ready } from '../../../../../@types/rendering/Ready';
import { releaseResources } from '../../../../../services/gpu/resources/releaseResources';
import type { FieldVolumesDef } from '../@types/FieldVolumesDef';
import { STAR_GRAIN_KEY } from '../data/starGrainVolume.constants';
import { encodeStarGrainBake } from '../render/encode/encodeStarGrainBake';

/**
 * Bakes the star grain in an encoder of its own and frees the bake's scratch right after the
 * submit: destroying earlier would invalidate the submit, and a stage row cannot do it because the
 * runner submits after the row returns. A contrast change calls this again, which re-makes the
 * scratch, so only the final texture stays resident.
 */
export function bakeStarGrain(volumes: Ready<FieldVolumesDef>, contrast: number): void {
  const { device, resources } = volumes;
  const encoder = device.createCommandEncoder({ label: 'galaxy:starGrainBake' });
  encodeStarGrainBake(encoder, volumes, contrast);
  device.queue.submit([encoder.finish()]);
  releaseResources(resources.starGrainScratch, STAR_GRAIN_KEY);
}
