/** horizonShellPipeline: the shell's one pipeline, pure additive (the shell is emissive, brightest at the Fresnel rim). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { HorizonShellRendererOptions } from '../../@types/HorizonShellRendererOptions';
import VERTEX from '../../../../../services/gpu/shaders/horizonShell/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/horizonShell/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../../services/gpu/lib/blendStates';
import { HORIZON_SHELL_LAYOUT } from '../layouts/horizonShellLayout';

export function horizonShellPipeline(opts: HorizonShellRendererOptions): RenderPipelineSpec {
  return {
    label: 'horizonShell-pipeline',
    layout: [HORIZON_SHELL_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
