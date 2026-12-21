import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { StructureMarkerBatch } from '../../@types/StructureMarkerBatch';
import type { StructureMarkersDef } from '../../@types/StructureMarkersDef';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { MARKER_CAMERA_UNIFORMS } from '../uniforms/structureMarkerCameraUniforms';
import { narrowMat4 } from '../../../../../utils/math/narrowMat4';
import { rebaseViewProj } from '../../../../../utils/camera/projection/rebaseViewProj';
import { MARKER_CAMERA_LAYOUT } from '../layouts/structureMarkerCameraLayout';
import { MARKER_SOURCE_LAYOUT } from '../layouts/structureMarkerSourceLayout';
import { MARKER_VERTEX_BUFFERS } from '../layouts/structureMarkerVertexLayout';

/**
 * One ring-pick draw per category over the instances the last `drawStructureMarkers` uploaded,
 * into a pass that already binds the r32uint pick attachment and its depth (the pipeline
 * writes and tests depth, so a galaxy in front of a ring claims the pixel). The matrix goes
 * to the pick's OWN camera buffer: the draw-time one holds the last visual frame's stale pose.
 * Voids are pickable, unlike their halo.
 */
export const drawStructureMarkerPick: DrawFn<
  StructureMarkersDef,
  [batch: StructureMarkerBatch, viewProj: Float64Array, viewportPx: Vec2, pxPerRad: number]
> = (pass, markers, batch, viewProj, viewportPx, pxPerRad) => {
  const { device, pipelines, resources } = markers;
  const { instances, pickCamera, fade } = resources;
  if (batch.total === 0 || instances.current === null) return;

  writeUniformBuffer(device, pickCamera, MARKER_CAMERA_UNIFORMS, {
    viewProj: narrowMat4(rebaseViewProj(viewProj, batch.eye)),
    viewportPx,
    pxPerRad,
  });
  pass.setPipeline(pipelines.ringPick);
  pass.setBindGroup(0, bindGroup(device, MARKER_CAMERA_LAYOUT, { camera: pickCamera }));
  pass.setBindGroup(1, bindGroup(device, FADE_UNIFORMS_LAYOUT, { fade }));
  for (const cat of batch.categories) {
    if (batch.counts[cat] === 0) continue;
    pass.setBindGroup(
      2,
      bindGroup(device, MARKER_SOURCE_LAYOUT, { source: resources[`source-${cat}`] }),
    );
    pass.setVertexBuffer(
      0,
      instances.current,
      batch.offsets[cat] * MARKER_VERTEX_BUFFERS[0].arrayStride,
    );
    pass.draw(6, batch.counts[cat], 0, 0);
  }
};
