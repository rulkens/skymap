/**
 * bodyGlintRenderer: the sub-pixel scene bodies as additive point sprites in the depthless HDR
 * accumulation. The layer repacks every glint's brightness and camera-relative anchor each frame,
 * so there is no upload-on-change step: `drawBodyGlints` takes the batch. Each Layer that glints
 * its own roster makes its own instance (one camera uniform, one fixed-capacity instance buffer).
 */

import type { BodyGlintRenderer } from '../@types/BodyGlintRenderer';
import { CAMERA_UNIFORM_BYTES } from '../../../lib/cameraUniforms';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { scratch } from '../../../resources/scratch';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { BODY_GLINT_STRIDE } from '../data/bodyGlintStride';
import { MAX_GLINTS } from '../data/maxGlints';
import { bodyGlintPipeline } from './pipelines/bodyGlintPipeline';

export function createBodyGlintRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): BodyGlintRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'bodyGlints',
      specs: { glints: bodyGlintPipeline({ targetFormat }) },
      resources: {
        uniforms: uniformBuffer('body-glints-uniform-buffer', CAMERA_UNIFORM_BYTES),
        scratch: scratch('body-glints-scratch', { floats: CAMERA_UNIFORM_BYTES / 4 }),
        instances: vertexBuffer('body-glints-instance-buffer', MAX_GLINTS * BODY_GLINT_STRIDE),
      },
    }),
  );
}
