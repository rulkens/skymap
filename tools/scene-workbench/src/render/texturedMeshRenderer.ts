/**
 * createTexturedMeshRenderer — the MVS mesh as an indexed, unlit, opaque pass (shaders/texturedMesh/)
 * that writes depth for the splats to blend against, plus the optional wireframe overlay
 * (shaders/meshWireframe/): WebGPU has no wireframe fill mode, so the edges are line-list draws
 * over the same positions, one per edge class (manifold, then open).
 */
import type { SceneTargetOptions } from '../../@types/SceneTargetOptions';
import type { TexturedMeshRenderer } from '../../@types/TexturedMeshRenderer';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { samplerSpec } from '../../../../src/services/gpu/resources/samplerSpec';
import { meshWireframePipeline } from './pipelines/meshWireframePipeline';
import { texturedMeshPipeline } from './pipelines/texturedMeshPipeline';

export function createTexturedMeshRenderer(
  device: GPUDevice,
  opts: SceneTargetOptions,
): TexturedMeshRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'scene-textured-mesh',
      pipelines: {
        mesh: texturedMeshPipeline(opts),
        manifoldWire: meshWireframePipeline(0, opts),
        openWire: meshWireframePipeline(1, opts),
      },
      resources: {
        sampler: samplerSpec('scene-textured-mesh-sampler', {
          magFilter: 'linear',
          minFilter: 'linear',
          addressModeU: 'clamp-to-edge',
          addressModeV: 'clamp-to-edge',
        }),
      },
    }),
  );
}
