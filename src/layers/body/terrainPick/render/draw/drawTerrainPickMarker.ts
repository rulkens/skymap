import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { TerrainPickMarkerDef } from '../../@types/TerrainPickMarkerDef';
import type { TerrainPickMarkerUniformValues } from '../../@types/TerrainPickMarkerUniformValues';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { TERRAIN_PICK_MARKER_UNIFORMS } from '../uniforms/terrainPickMarkerUniforms';
import { TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT } from '../../data/terrainPickMarkerQuadVertexCount.constants';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { TERRAIN_PICK_MARKER_LAYOUT } from '../layouts/terrainPickMarkerLayout';

/** Draw the underlay, then the depth-tested marker ON TOP of it, into the open pass. */
export const drawTerrainPickMarker: DrawFn<
  TerrainPickMarkerDef,
  [uniforms: TerrainPickMarkerUniformValues]
> = (pass, marker, uniforms) => {
  const { device, pipelines, resources } = marker;
  writeUniformBuffer(device, resources.uniforms, TERRAIN_PICK_MARKER_UNIFORMS, uniforms);

  pass.setBindGroup(
    0,
    bindGroup(device, TERRAIN_PICK_MARKER_LAYOUT, { uniforms: resources.uniforms }),
  );
  pass.setPipeline(pipelines.occluded);
  pass.draw(TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT, 1, 0, 0);
  pass.setPipeline(pipelines.marker);
  pass.draw(TERRAIN_PICK_MARKER_QUAD_VERTEX_COUNT, 1, 0, 0);
};
