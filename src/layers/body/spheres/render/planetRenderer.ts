/**
 * planetRenderer: flat-lit albedo planets in the opaque near-field foreground
 * target. The uploaded `uvSphereMesh` is NOT the surface: the vertex stage inflates
 * it into a shell circumscribing the body and the fragment recovers the analytic
 * sphere per pixel (`shaders/lib/analyticSphere.wesl`), as `texturedBodyRenderer`
 * and `bodyPickRenderer` do. The atmosphere shell rays against a perfectly round
 * ground radius, so a polygon inscribed 0.2-0.4% inside it leaves a limb sliver
 * neither rasterises; every body gets the ray test, textured or not.
 *
 * Shading: one lambert dot against the per-instance body-local sun direction plus
 * an ambient floor (`planet/fragment.wesl`, `lib/bodyLighting.wesl`). MVP, albedo,
 * sun and camera ride a per-instance vertex record. `planetsPass` calls `draw` once
 * per body-m slab row inside ONE submit, so each `hostId` gets its OWN instance
 * buffer; a shared one would let a later row's `writeBuffer` clobber an earlier.
 */

import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { PlanetRenderer } from '../@types/PlanetRenderer';
import { uvSphereMesh } from '../../../../utils/math/uvSphereMesh';
import {
  BODY_SPHERE_RINGS,
  BODY_SPHERE_SEGMENTS,
} from '../../../../data/bodies/sphereTessellation';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { INSTANCE_FLOATS, INSTANCE_STRIDE, planetPipelineSpec } from './planetPipelines';
import type { PositionedId } from '../../../../@types/scene/PositionedId';

/** @param reversedZ this slab's depth convention (`SLAB_REVERSED_Z`), resolved by `resolveDepthCompare`. */
export async function createPlanetRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): Promise<PlanetRenderer> {
  const mesh = uvSphereMesh(BODY_SPHERE_SEGMENTS, BODY_SPHERE_RINGS);
  const indexCount = mesh.indices.length;

  const positionBuffer = device.createBuffer({
    label: 'planet-position-vbo',
    size: mesh.positions.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(positionBuffer, 0, mesh.positions);

  const indexBuffer = device.createBuffer({
    label: 'planet-index-ibo',
    size: mesh.indices.byteLength,
    usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(indexBuffer, 0, mesh.indices);

  const pipeline = await renderPipeline(
    device,
    planetPipelineSpec(targetFormat, depthFormat, reversedZ),
  );

  // One fixed one-instance buffer per `hostId` (see the module header).
  const bodies = new Map<PositionedId, GPUBuffer>();

  function draw(pass: GPURenderPassEncoder, hostId: PositionedId, instance: Float32Array): void {
    let buffer = bodies.get(hostId);
    if (buffer === undefined) {
      buffer = device.createBuffer({
        label: `planet-instance-vbo-${hostId}`,
        size: INSTANCE_STRIDE,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
      bodies.set(hostId, buffer);
    }

    device.queue.writeBuffer(buffer, 0, instance, 0, INSTANCE_FLOATS);

    pass.setPipeline(pipeline);
    pass.setVertexBuffer(0, positionBuffer);
    pass.setVertexBuffer(1, buffer);
    pass.setIndexBuffer(indexBuffer, 'uint16');
    pass.drawIndexed(indexCount, 1);
  }

  function destroy(): void {
    positionBuffer.destroy();
    indexBuffer.destroy();
    for (const buffer of bodies.values()) buffer.destroy();
    bodies.clear();
  }

  const renderer: PlanetRenderer = {
    label: 'planetRenderer',
    draw,
    destroy,
  };
  renderer satisfies Renderer;
  return renderer;
}
