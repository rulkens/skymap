/** meshContactPipeline: the baked contact mask as a box decal multiplied onto the row's colour. */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MeshContactPipelineOptions } from '../../@types/MeshContactPipelineOptions';
import VERTEX from '../../../../shaders/bodies/contactShadow/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/contactShadow/fragment.wesl?static';
import { MESH_CONTACT_LAYOUT } from '../layouts/meshContactLayout';

export function meshContactPipeline(opts: MeshContactPipelineOptions): RenderPipelineSpec {
  return {
    label: 'meshBody-contact-pipeline',
    layout: [MESH_CONTACT_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [
        {
          format: opts.targetFormat,
          // colour × shade. Alpha is the overlays' transmittance and stays put.
          blend: {
            color: { srcFactor: 'dst', dstFactor: 'zero' },
            alpha: { srcFactor: 'zero', dstFactor: 'one' },
          },
        },
      ],
    },
    // Back faces only, so the box still rasterises with the eye inside it. No depthStencil:
    // this draws in a 'sample' step, which attaches no depth.
    primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode: 'front' },
  };
}
