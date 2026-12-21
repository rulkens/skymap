/**
 * selectionRingRenderer: the selection halo as one instanced quad, drawn on the swap chain after
 * tone-map (premultiplied OVER, so at alpha 0 it reveals the chain beneath). A separate renderer
 * rather than a branch in the points shader: one galaxy in ~2.5 M point fragments ever takes
 * that branch. Camera (80 B) and selection (32 B: the vec3 rounds the struct up) are separate
 * uniforms, so the selection uploads only on frames a pass draws a ring.
 */

import type { SelectionRingRenderer } from '../@types/SelectionRingRenderer';
import { CAMERA_UNIFORM_BYTES } from '../../../lib/cameraUniforms';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { OCCLUSION_DEPTH_UNIFORM_BYTES } from '../../labels/occlusionCoverageGroup';
import { SELECTION_UNIFORM_BYTES } from '../data/selectionUniformBytes.constants';
import { selectionRingOcclusionPipeline } from './pipelines/selectionRingOcclusionPipeline';
import { selectionRingPipeline } from './pipelines/selectionRingPipeline';

export function createSelectionRingRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): SelectionRingRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'selectionRing',
      // The occluded pipeline draws when a frame hands over its scene colour; otherwise the plain one.
      pipelines: {
        plain: selectionRingPipeline({ targetFormat }),
        occlude: selectionRingOcclusionPipeline({ targetFormat }),
      },
      resources: {
        camera: uniformBuffer('selection-ring-camera', CAMERA_UNIFORM_BYTES),
        selection: uniformBuffer('selection-ring-selection', SELECTION_UNIFORM_BYTES),
        depthFrame: uniformBuffer('selection-ring-depth-frame', OCCLUSION_DEPTH_UNIFORM_BYTES),
      },
    }),
  );
}
