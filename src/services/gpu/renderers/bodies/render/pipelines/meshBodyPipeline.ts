/** meshBodyPipeline: the authored mesh, opaque, unculled (both approved sources are glTF `doubleSided`). */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MeshBodyPipelineOptions } from '../../@types/MeshBodyPipelineOptions';
import VERTEX from '../../../../shaders/bodies/meshBody/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/meshBody/fragment.wesl?static';
import { horizonLookupConstants } from '../../../../../../utils/gpu/horizonLookupConstants';
import { resolveDepthCompare } from '../../../../../../utils/gpu/resolveDepthCompare';
import { MESH_BODY_LAYOUT } from '../layouts/meshBodyLayout';
import { MESH_BODY_VERTEX_LAYOUT } from '../layouts/meshBodyVertexLayout';
import { MESH_GLOBAL_LAYOUT } from '../layouts/meshGlobalLayout';
import { MESH_HORIZON_LAYOUT } from '../layouts/meshHorizonLayout';

export function meshBodyPipeline(opts: MeshBodyPipelineOptions): RenderPipelineSpec {
  return {
    label: 'meshBody-pipeline',
    layout: [MESH_BODY_LAYOUT, MESH_GLOBAL_LAYOUT, MESH_HORIZON_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: MESH_BODY_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // The sun alone: a mesh body has no sky term to dim.
      constants: horizonLookupConstants(false),
      // No blend descriptor = opaque replace; the foreground composite blends the whole layer.
      targets: [{ format: opts.targetFormat }],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw',
      // A petal or leaf is a single sheet with no interior, so culling its far side deletes
      // half the plant. `frontFace` still earns its keep: the fragment reads `front_facing`
      // to flip the normal.
      cullMode: 'none',
    },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
