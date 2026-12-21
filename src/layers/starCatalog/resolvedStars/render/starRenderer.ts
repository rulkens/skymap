/**
 * starRenderer: a resolved (sphere-filling) star, flat emissive in the near-field foreground target.
 * The shared `uvSphereMesh` with positions only (the fragment samples nothing, so no uv stream),
 * and one 80-byte `TintedSphereUniforms` buffer (MVP, tint, opacity) that `drawStar` writes whole:
 * draw at most once per frame, or the writes race the pending submit.
 */

import type { StarRenderer } from '../@types/StarRenderer';
import type { StarRendererOptions } from '../@types/StarRendererOptions';
import {
  BODY_SPHERE_RINGS,
  BODY_SPHERE_SEGMENTS,
} from '../../../../data/bodies/sphereTessellation';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import VERTEX from '../../../../services/gpu/shaders/bodies/star/vertex.wesl?static';
import { uvSphereMesh } from '../../../../utils/math/uvSphereMesh';
import { starPipeline } from './pipelines/starPipeline';

export function createStarRenderer(device: GPUDevice, opts: StarRendererOptions): StarRenderer {
  const mesh = uvSphereMesh(BODY_SPHERE_SEGMENTS, BODY_SPHERE_RINGS);
  return createRenderer(
    device,
    rendererDef({
      label: 'star',
      specs: { sphere: starPipeline(opts) },
      resources: {
        uniforms: uniformBuffer(
          'star-uniform-buffer',
          VERTEX.structs.TintedSphereUniforms.uniform.size,
        ),
        mesh: meshBuffers('star', [mesh.positions], mesh.indices),
      },
    }),
  );
}
