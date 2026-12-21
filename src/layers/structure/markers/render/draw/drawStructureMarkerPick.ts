import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { StructureMarkerBatch } from '../../@types/StructureMarkerBatch';
import type { StructureMarkersDef } from '../../@types/StructureMarkersDef';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { MARKER_CAMERA_UNIFORMS } from '../../data/structureMarkerCameraUniforms';
import { narrowMat4 } from '../../../../../utils/math/narrowMat4';
import { rebaseViewProj } from '../../../../../utils/camera/projection/rebaseViewProj';
import { MARKER_INSTANCE_BYTES } from '../../data/structureMarkerInstance';
import { MARKER_CAMERA_LAYOUT } from '../layouts/structureMarkerCameraLayout';
import { MARKER_SOURCE_LAYOUT } from '../layouts/structureMarkerSourceLayout';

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

  writeUniforms(MARKER_CAMERA_UNIFORMS, batch.camera, {
    viewProj: narrowMat4(rebaseViewProj(viewProj, batch.eye)),
    viewportPx,
    pxPerRad,
  });
  device.queue.writeBuffer(pickCamera, 0, batch.camera);
  pass.setPipeline(pipelines.ringPick);
  pass.setBindGroup(0, cachedBindGroup(device, MARKER_CAMERA_LAYOUT, pickCamera));
  pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, fade));
  for (const cat of batch.categories) {
    if (batch.counts[cat] === 0) continue;
    pass.setBindGroup(2, cachedBindGroup(device, MARKER_SOURCE_LAYOUT, resources[`source-${cat}`]));
    pass.setVertexBuffer(0, instances.current, batch.offsets[cat] * MARKER_INSTANCE_BYTES);
    pass.draw(6, batch.counts[cat], 0, 0);
  }
};
