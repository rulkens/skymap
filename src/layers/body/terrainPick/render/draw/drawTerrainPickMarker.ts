import type { Ready } from '../../../../../@types/rendering/Ready';
import type { TerrainPickMarkerDef } from '../../@types/TerrainPickMarkerDef';
import type { TerrainPickMarkerUniformValues } from '../../@types/TerrainPickMarkerUniformValues';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { TERRAIN_PICK_MARKER_UNIFORMS } from '../../data/terrainPickMarkerUniforms';
import { TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT } from '../../data/terrainPickMarkerQuadVertexCount';
import { TERRAIN_PICK_MARKER_LAYOUT } from '../layouts/terrainPickMarkerLayout';

const scratch = new Float32Array(TERRAIN_PICK_MARKER_UNIFORMS.size / 4);
const bindGroups = new WeakMap<GPUBuffer, GPUBindGroup>();

/** Draw the underlay, then the depth-tested marker ON TOP of it, into the open pass. */
export function drawTerrainPickMarker(
  pass: GPURenderPassEncoder,
  marker: Ready<TerrainPickMarkerDef>,
  uniforms: TerrainPickMarkerUniformValues,
): void {
  const { device, pipelines, resources } = marker;
  writeUniforms(TERRAIN_PICK_MARKER_UNIFORMS, scratch, uniforms);
  device.queue.writeBuffer(resources.uniforms, 0, scratch);

  let bindGroup = bindGroups.get(resources.uniforms);
  if (bindGroup === undefined) {
    bindGroup = device.createBindGroup({
      label: 'terrain-pick-marker-bg',
      layout: bindGroupLayout(device, TERRAIN_PICK_MARKER_LAYOUT),
      entries: [{ binding: 0, resource: { buffer: resources.uniforms } }],
    });
    bindGroups.set(resources.uniforms, bindGroup);
  }
  pass.setBindGroup(0, bindGroup);
  pass.setPipeline(pipelines.occluded);
  pass.draw(TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT, 1, 0, 0);
  pass.setPipeline(pipelines.marker);
  pass.draw(TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT, 1, 0, 0);
}
