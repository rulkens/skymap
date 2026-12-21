/**
 * terrainPickMarkerRenderer — the terrain-pick debug marker: one screen-facing
 * proxy quad, one ray-traced sphere, one analytic `frag_depth` against the SAME
 * depth attachment and convention the surface tiles use. TWO draws of it — a
 * dim depth-blind underlay, then the depth-tested marker over it — so the part
 * the terrain hides stays visible AS hidden and the buried fraction is the
 * measurement. Depth intent is `'nearer'`, not the tiles' `'nearer-or-equal'`:
 * a tie belongs to the terrain, or a marker exactly on the surface would hide
 * the seam.
 */

import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { TerrainPickMarkerRenderer } from '../@types/TerrainPickMarkerRenderer';
import { bindGroupLayout as bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import {
  TERRAIN_PICK_MARKER_LAYOUT,
  markerPipelineSpec,
  occludedMarkerPipelineSpec,
} from './terrainPickMarkerPipelines';

/** The one matching statement of `terrainPickMarker/io.wesl`'s byte layout. */
const UNIFORM_BYTES = 112;
const F32_VP = 0;
const F32_CENTRE_REL_EYE_M = 16;
const F32_RADIUS_M = 19;
const F32_CAM_RIGHT = 20;
const F32_CAM_UP = 24;

/** Strip corners. */
const QUAD_VERTEX_COUNT = 4;

/**
 * @param reversedZ this slab's depth convention, resolved through
 *   `resolveDepthCompare` — never a hardcoded `'greater'` (see that file).
 */
export async function createTerrainPickMarkerRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): Promise<TerrainPickMarkerRenderer> {
  const bindGroupLayout = bindGroupLayoutOf(device, TERRAIN_PICK_MARKER_LAYOUT);
  const [occludedPipeline, pipeline] = await Promise.all([
    renderPipeline(device, occludedMarkerPipelineSpec(targetFormat, depthFormat)),
    renderPipeline(device, markerPipelineSpec(targetFormat, depthFormat, reversedZ)),
  ]);

  const uniformBuffer = device.createBuffer({
    label: 'terrain-pick-marker-uniforms',
    size: UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const uniformScratch = new Float32Array(UNIFORM_BYTES / 4);

  const bindGroup = device.createBindGroup({
    label: 'terrain-pick-marker-bg',
    layout: bindGroupLayout,
    entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
  });

  const renderer: TerrainPickMarkerRenderer = {
    label: 'terrainPickMarkerRenderer',

    draw(pass, args) {
      uniformScratch.set(args.vp, F32_VP);
      uniformScratch.set(args.centreRelEyeM, F32_CENTRE_REL_EYE_M);
      uniformScratch[F32_RADIUS_M] = args.radiusM;
      uniformScratch.set(args.camRight, F32_CAM_RIGHT);
      uniformScratch.set(args.camUp, F32_CAM_UP);
      device.queue.writeBuffer(uniformBuffer, 0, uniformScratch);

      pass.setBindGroup(0, bindGroup);
      // Underlay first: the depth-tested draw has to land ON TOP of it.
      pass.setPipeline(occludedPipeline);
      pass.draw(QUAD_VERTEX_COUNT, 1, 0, 0);
      pass.setPipeline(pipeline);
      pass.draw(QUAD_VERTEX_COUNT, 1, 0, 0);
    },

    destroy(): void {
      uniformBuffer.destroy();
    },
  };
  renderer satisfies Renderer;
  return renderer;
}
