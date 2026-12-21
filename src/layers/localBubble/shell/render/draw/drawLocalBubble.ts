import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { ShellMesh } from '../../../@types/ShellMesh';
import type { LocalBubbleDef } from '../../@types/LocalBubbleDef';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { LOCAL_BUBBLE_TINT } from '../../data/localBubbleTint';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { LOCAL_BUBBLE_UNIFORMS } from '../../data/localBubbleUniforms';
import { localBubbleModelMatrix } from '../../utils/localBubbleModelMatrix';
import { LOCAL_BUBBLE_LAYOUT } from '../layouts/localBubbleLayout';

/** The shell never reads the camera's viewport or pixel scale. */
const UNREAD_VIEWPORT: Vec2 = [0, 0];

/**
 * Draw the committed `mesh` (the slot's value, which `uploadLocalBubbleMesh` filled the buffers
 * from) as one additive `drawIndexed`. The mesh's dtype picks the pipeline.
 */
export const drawLocalBubble: DrawFn<
  LocalBubbleDef,
  [mesh: ShellMesh, viewProj: Float32Array, eyeMpc: Readonly<Vec3>, opacity: number]
> = (pass, bubble, mesh, viewProj, eyeMpc, opacity) => {
  const { device, pipelines, resources } = bubble;
  const { positions, normals, indices, scratch, uniforms } = resources;
  if (!positions.current || !normals.current || !indices.current) return;

  writeUniforms(LOCAL_BUBBLE_UNIFORMS, scratch, {
    cam: { viewProj, viewportPx: UNREAD_VIEWPORT, pxPerRad: 0 },
    model: localBubbleModelMatrix(mesh),
    eye: eyeMpc,
    opacity,
    tint: LOCAL_BUBBLE_TINT,
  });
  device.queue.writeBuffer(uniforms, 0, scratch);

  pass.setPipeline(pipelines[mesh.dtype]);
  pass.setBindGroup(0, cachedBindGroup(device, LOCAL_BUBBLE_LAYOUT, uniforms));
  pass.setVertexBuffer(0, positions.current);
  pass.setVertexBuffer(1, normals.current);
  pass.setIndexBuffer(indices.current, 'uint32');
  // Counted off the buffer, not `mesh`: between an upload and the slot's commit they can differ.
  pass.drawIndexed(indices.current.size / Uint32Array.BYTES_PER_ELEMENT);
};
