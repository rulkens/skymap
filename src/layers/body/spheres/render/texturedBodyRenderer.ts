/**
 * texturedBodyRenderer: one lit, textured unit sphere shared by every textured body except
 * Earth, whose atmosphere/specular path diverges into its own renderer. The uploaded
 * `uvSphereMesh` is NOT the surface: the vertex stage inflates it into a shell that CIRCUMSCRIBES
 * the body and the fragment recovers the analytic sphere per pixel, so the silhouette is a
 * pixel-exact circle at the radius the atmosphere shell rays against, not a polygon inscribed
 * 0.2-0.4% inside it whose sliver the background shows through (maths in
 * `shaders/lib/analyticSphere.wesl`). Each body owns its own maps and uniform buffer, so no
 * per-frame write can race another body's draw.
 */

import type { TexturedBodyRenderer } from '../@types/TexturedBodyRenderer';
import type { TexturedBodyRendererOptions } from '../@types/TexturedBodyRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import {
  BODY_SPHERE_RINGS,
  BODY_SPHERE_SEGMENTS,
} from '../../../../data/bodies/sphereTessellation';
import { uvSphereMesh } from '../../../../utils/math/uvSphereMesh';
import { texturedBodyResources } from '../utils/texturedBodyResources';
import { texturedBodyPipeline } from './pipelines/texturedBodyPipeline';

export function createTexturedBodyRenderer(
  device: GPUDevice,
  opts: TexturedBodyRendererOptions,
): TexturedBodyRenderer {
  const mesh = uvSphereMesh(BODY_SPHERE_SEGMENTS, BODY_SPHERE_RINGS);
  return createRenderer(
    device,
    rendererDef({
      label: 'texturedBody',
      pipelines: { body: texturedBodyPipeline(opts) },
      resources: texturedBodyResources(
        meshBuffers({ positions: mesh.positions, uvs: mesh.uvs, indices: mesh.indices }),
      ),
    }),
  );
}
