import type { Ready } from '../../../../../@types/rendering/Ready';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { ShellMesh } from '../../../@types/ShellMesh';
import type { LocalBubbleDef } from '../../@types/LocalBubbleDef';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import {
  LOCAL_BUBBLE_EYE_F32,
  LOCAL_BUBBLE_MODEL_F32,
  LOCAL_BUBBLE_OPACITY_F32,
  LOCAL_BUBBLE_TINT_F32,
} from '../../data/localBubbleUniforms';
import { LOCAL_BUBBLE_TINT } from '../../data/localBubbleTint';
import { localBubbleModelMatrix } from '../../utils/localBubbleModelMatrix';
import { LOCAL_BUBBLE_LAYOUT } from '../layouts/localBubbleLayout';

/**
 * Draw the committed `mesh` (the slot's value, which `uploadLocalBubbleMesh` filled the buffers
 * from) as one additive `drawIndexed`. The mesh's dtype picks the pipeline.
 */
export function drawLocalBubble(
  pass: GPURenderPassEncoder,
  bubble: Ready<LocalBubbleDef>,
  mesh: ShellMesh,
  viewProj: Float32Array,
  eyeMpc: Readonly<Vec3>,
  opacity: number,
): void {
  const { device, pipelines, resources } = bubble;
  const { positions, normals, indices, scratch, uniforms } = resources;
  if (!positions.current || !normals.current || !indices.current) return;

  scratch.set(viewProj, 0);
  scratch.set(localBubbleModelMatrix(mesh), LOCAL_BUBBLE_MODEL_F32);
  scratch.set(eyeMpc, LOCAL_BUBBLE_EYE_F32);
  scratch[LOCAL_BUBBLE_OPACITY_F32] = opacity;
  scratch.set(LOCAL_BUBBLE_TINT, LOCAL_BUBBLE_TINT_F32);
  device.queue.writeBuffer(uniforms, 0, scratch);

  pass.setPipeline(pipelines[mesh.dtype]);
  pass.setBindGroup(0, cachedBindGroup(device, LOCAL_BUBBLE_LAYOUT, uniforms));
  pass.setVertexBuffer(0, positions.current);
  pass.setVertexBuffer(1, normals.current);
  pass.setIndexBuffer(indices.current, 'uint32');
  // Counted off the buffer, not `mesh`: between an upload and the slot's commit they can differ.
  pass.drawIndexed(indices.current.size / Uint32Array.BYTES_PER_ELEMENT);
}
