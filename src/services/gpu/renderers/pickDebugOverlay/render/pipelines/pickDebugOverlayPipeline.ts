import VERTEX from '../../../../shaders/pickDebugOverlay/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/pickDebugOverlay/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../lib/blendStates';
import { PICK_DEBUG_OVERLAY_LAYOUT } from '../layouts/pickDebugOverlayLayout';

export function pickDebugOverlayPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'pickDebugOverlay-pipeline',
    layout: [PICK_DEBUG_OVERLAY_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Premultiplied OVER: the fragment emits (col * alpha, alpha), and alpha 0
      // background pixels leave the scene untouched.
      targets: [{ format: opts.targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
