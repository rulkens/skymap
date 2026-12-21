import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { TerrainPickMarkerDef } from '../../@types/TerrainPickMarkerDef';
import type { TerrainPickMarkerUniformValues } from '../../@types/TerrainPickMarkerUniformValues';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { TERRAIN_PICK_MARKER_UNIFORMS } from '../../data/terrainPickMarkerUniforms';
import { TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT } from '../../data/terrainPickMarkerQuadVertexCount';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { TERRAIN_PICK_MARKER_LAYOUT } from '../layouts/terrainPickMarkerLayout';

/** Draw the underlay, then the depth-tested marker ON TOP of it, into the open pass. */
export const drawTerrainPickMarker: DrawFn<
  TerrainPickMarkerDef,
  [uniforms: TerrainPickMarkerUniformValues]
> = (pass, marker, uniforms) => {
  const { device, pipelines, resources } = marker;
  writeUniforms(TERRAIN_PICK_MARKER_UNIFORMS, resources.scratch, uniforms);
  device.queue.writeBuffer(resources.uniforms, 0, resources.scratch);

  pass.setBindGroup(0, cachedBindGroup(device, TERRAIN_PICK_MARKER_LAYOUT, resources.uniforms));
  pass.setPipeline(pipelines.occluded);
  pass.draw(TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT, 1, 0, 0);
  pass.setPipeline(pipelines.marker);
  pass.draw(TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT, 1, 0, 0);
};
