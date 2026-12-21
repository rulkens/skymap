/** planetPipeline: the flat-lit planet's one pipeline (no bind groups; everything rides the instance record). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { PlanetRendererOptions } from '../../@types/PlanetRendererOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../services/gpu/shaders/bodies/planet/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/planet/fragment.wesl?static';
import { PLANET_VERTEX_LAYOUT } from '../layouts/planetVertexLayout';

export function planetPipeline(opts: PlanetRendererOptions): RenderPipelineSpec {
  return {
    label: 'planet-pipeline',
    layout: [],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: PLANET_VERTEX_LAYOUT },
    fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: opts.targetFormat }] },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // matches uvSphereMesh winding
      // Keep the proxy's FAR hemisphere: front faces would vanish once the camera crossed
      // inside the 5% shell (a legal close approach) and take the body with them.
      cullMode: 'front',
    },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
