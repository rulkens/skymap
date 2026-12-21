import type { BodyGlintRenderer } from '../@types/BodyGlintRenderer';
import VERTEX from '../../../shaders/bodies/bodyGlint/vertex.wesl?static';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { scratch } from '../../../resources/scratch';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { BODY_GLINT_VERTEX_LAYOUT } from './layouts/bodyGlintVertexLayout';
import { MAX_GLINTS } from '../data/maxGlints.constants';
import { bodyGlintPipeline } from './pipelines/bodyGlintPipeline';

/**
 * bodyGlintRenderer: the sub-pixel scene bodies as additive point sprites in the depthless HDR
 * accumulation. The layer repacks every glint's brightness and camera-relative anchor each frame,
 * so there is no upload-on-change step: `drawBodyGlints` packs the batch. Each Layer that glints
 * its own roster makes its own instance (one camera uniform, one fixed-capacity instance buffer).
 */
export function createBodyGlintRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): BodyGlintRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'bodyGlints',
      pipelines: { glints: bodyGlintPipeline({ targetFormat }) },
      resources: {
        uniforms: uniformBuffer(VERTEX.structs.CameraUniforms.uniform.size),
        instances: vertexBuffer(MAX_GLINTS * BODY_GLINT_VERTEX_LAYOUT[0].arrayStride),
        position: scratch({ floats: MAX_GLINTS * 3 }),
        color: scratch({ floats: MAX_GLINTS * 3 }),
        brightness: scratch({ floats: MAX_GLINTS }),
      },
    }),
  );
}
