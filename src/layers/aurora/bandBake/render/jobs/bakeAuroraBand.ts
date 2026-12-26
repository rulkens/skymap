import { compilePipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import type { JobFn } from '../../../../../@types/rendering/JobFn';
import { ready } from '../../../../../services/gpu/ready';
import type { AuroraBand } from '../../../band/@types/AuroraBand';
import type { BandSeed } from '../../../band/@types/BandSeed';
import { BAND_FRAMES } from '../../../band/data/auroraBand.constants';
import { destroyAuroraBand } from '../../../band/utils/destroyAuroraBand';
import type { BandBakeDef } from '../../@types/BandBakeDef';
import { createBandBakeRun } from '../../utils/createBandBakeRun';
import { createBandOutputs } from '../../utils/createBandOutputs';
import { releaseBandBakeScratch } from '../../utils/releaseBandBakeScratch';
import { writeBandBakeUniforms } from '../../utils/writeBandBakeUniforms';
import { encodeBandFirstStage } from '../encode/encodeBandFirstStage';
import { encodeBandStage } from '../encode/encodeBandStage';
import { encodeDyeReach } from '../encode/encodeDyeReach';

/**
 * Bakes a seed into a new band, which the caller owns; the scratch is freed when it returns. One
 * submit per stage, each awaited, so frames draw between them and `signal` can stop the bake
 * there, with an `AbortError`. One bake at a time per renderer, since they share the scratch: the
 * band slot's commit chain sees to that. Nothing races and nothing is random, so one device gives
 * one band per seed; another GPU may round differently, which the fluid amplifies.
 *
 * @param pleatKm the fine strip's periodic length: the labels are stored as a phase of it
 */
export const bakeAuroraBand: JobFn<
  BandBakeDef,
  [seed: BandSeed, pleatKm: number, signal?: AbortSignal],
  AuroraBand
> = async (renderer, seed, pleatKm, signal) => {
  const { device } = renderer;
  await Promise.all(
    Object.values(renderer.pipelines).map((spec) => compilePipeline(device, spec).promise),
  );
  signal?.throwIfAborted();
  const baker = ready(device, renderer);
  if (baker === null) throw new Error('aurora band bake pipelines did not compile');

  const band = createBandOutputs(device, seed);
  const submit = async (label: string, encode: (encoder: GPUCommandEncoder) => void) => {
    const encoder = device.createCommandEncoder({ label });
    encode(encoder);
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    signal?.throwIfAborted();
  };
  try {
    const run = createBandBakeRun(baker, seed, band);
    writeBandBakeUniforms(baker, run, seed, pleatKm);
    await submit('aurora-band-stage-0', (encoder) => encodeBandFirstStage(encoder, baker, run));
    for (let stage = 1; stage < BAND_FRAMES; stage += 1) {
      await submit(`aurora-band-stage-${stage}`, (encoder) =>
        encodeBandStage(encoder, baker, run, stage),
      );
    }
    await submit('aurora-band-footprint', (encoder) => encodeDyeReach(encoder, baker, run));
    return band;
  } catch (error) {
    destroyAuroraBand(band);
    throw error;
  } finally {
    releaseBandBakeScratch(renderer);
  }
};
