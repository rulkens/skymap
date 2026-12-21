/**
 * occlusionMaskRenderer — a covering triangle that turns the overlay joint
 * (`occlusionCoverageGroup`, the shader's group(1)) into one (coverage, distance km)
 * texel per pixel (`shaders/occlusionMask`). The depth frame is a uniform written per draw,
 * which is safe only because each view that draws this has its own submit (`renderFrame`).
 */

import type { OcclusionMaskRenderer } from '../../../../../@types/rendering/OcclusionMaskRenderer';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { OCCLUSION_DEPTH_UNIFORM_BYTES } from '../../labels/occlusionCoverageGroup';
import { occlusionMaskPipeline } from './pipelines/occlusionMaskPipeline';

export function createOcclusionMaskRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): OcclusionMaskRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'occlusionMask',
      pipelines: { mask: occlusionMaskPipeline(opts) },
      resources: {
        depthFrame: uniformBuffer('occlusionMask-depth-frame', OCCLUSION_DEPTH_UNIFORM_BYTES),
      },
    }),
  );
}
