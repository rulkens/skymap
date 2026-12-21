import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { ADDITIVE_BLEND } from '../../../../../../services/gpu/lib/blendStates';
import PRESENT from '../../../../../../services/gpu/shaders/milkyWay/ismMap/ismMapPresent.wesl?static';
import { ISM_MAP_PRESENT_LAYOUT } from '../layouts/ismMapPresentLayout';

/** Additive, not a replace: this draws into a scene pass that already carries the background extras' glow. */
export function ismMapPresentPipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'galaxy:ismMapPresentPipe',
    layout: [ISM_MAP_PRESENT_LAYOUT],
    vertex: { module: PRESENT, entryPoint: 'vs' },
    fragment: {
      module: PRESENT,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
