/**
 * domeResampleRenderer — a covering triangle that fisheye-resamples the five
 * `dome-cube` faces into `hdr` (`shaders/domeResample`), and a second pipeline
 * that carries their occlusion masks to the same image. One sampled texture,
 * no uniforms: the tilt lives only in the face rotations baked into
 * `dome-cube`'s layers.
 */

import type { DomeResampleRenderer } from '../../../../../@types/rendering/DomeResampleRenderer';
import type { DomeResampleRendererOptions } from '../../../../../@types/rendering/DomeResampleRendererOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { DOME_RESAMPLE_SAMPLER } from '../data/domeResampleSampler.constants';
import { domeResampleOcclusionPipeline } from './pipelines/domeResampleOcclusionPipeline';
import { domeResamplePipeline } from './pipelines/domeResamplePipeline';

export function createDomeResampleRenderer(
  device: GPUDevice,
  opts: DomeResampleRendererOptions,
): DomeResampleRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'domeResample',
      specs: {
        colour: domeResamplePipeline({ targetFormat: opts.targetFormat }),
        occlusion: domeResampleOcclusionPipeline({ targetFormat: opts.occlusionFormat }),
      },
      resources: { sampler: DOME_RESAMPLE_SAMPLER },
    }),
  );
}
