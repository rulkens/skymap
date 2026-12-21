import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { StructureMarkerBatch } from '../../@types/StructureMarkerBatch';
import type { StructureMarkerDescriptor } from '../../@types/StructureMarkerDescriptor';
import type { StructureMarkersDef } from '../../@types/StructureMarkersDef';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { setBufferData } from '../../../../../services/gpu/resources/setBufferData';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { MARKER_CAMERA_UNIFORMS } from '../../data/structureMarkerCameraUniforms';
import { narrowMat4 } from '../../../../../utils/math/narrowMat4';
import { rebaseViewProj } from '../../../../../utils/camera/projection/rebaseViewProj';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import { MARKER_INSTANCE_BYTES, MARKER_INSTANCE_FLOATS } from '../../data/structureMarkerInstance';
import { packStructureMarkers } from '../../utils/packStructureMarkers';
import { MARKER_CAMERA_LAYOUT } from '../layouts/structureMarkerCameraLayout';
import { MARKER_SOURCE_LAYOUT } from '../layouts/structureMarkerSourceLayout';

/**
 * Pack `descriptors` against `camPos`, upload them, and draw halos then rings, one draw per
 * category. Each category's run is bound by vertex-buffer offset (not firstInstance), so the
 * shader's instance_index runs 0..count-1 per category: load-bearing for the pick path.
 * Voids skip the halo (a halo implies matter where the structure is an absence).
 */
export const drawStructureMarkers: DrawFn<
  StructureMarkersDef,
  [
    batch: StructureMarkerBatch,
    descriptors: readonly StructureMarkerDescriptor[],
    camPos: Readonly<Vec3>,
    viewProj: Float64Array,
    viewportPx: Vec2,
    pxPerRad: number,
  ]
> = (pass, markers, batch, descriptors, camPos, viewProj, viewportPx, pxPerRad) => {
  const { device, pipelines, resources } = markers;
  const { instances, camera, fade } = resources;
  packStructureMarkers(batch, descriptors, camPos);
  if (batch.total === 0) return;

  if (instances.current === null || instances.current.size < batch.cpu.byteLength) {
    setBufferData(device, instances, batch.cpu);
  } else {
    device.queue.writeBuffer(
      instances.current,
      0,
      batch.cpu,
      0,
      batch.total * MARKER_INSTANCE_FLOATS,
    );
  }
  const buffer = instances.current!;

  writeUniforms(MARKER_CAMERA_UNIFORMS, batch.camera, {
    viewProj: narrowMat4(rebaseViewProj(viewProj, batch.eye)),
    viewportPx,
    pxPerRad,
  });
  device.queue.writeBuffer(camera, 0, batch.camera);
  pass.setBindGroup(0, cachedBindGroup(device, MARKER_CAMERA_LAYOUT, camera));
  pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, fade));

  const run = (cat: (typeof batch.categories)[number]) => {
    pass.setBindGroup(2, cachedBindGroup(device, MARKER_SOURCE_LAYOUT, resources[`source-${cat}`]));
    pass.setVertexBuffer(0, buffer, batch.offsets[cat] * MARKER_INSTANCE_BYTES);
    pass.draw(6, batch.counts[cat], 0, 0);
  };
  pass.setPipeline(pipelines.halo);
  for (const cat of batch.categories) if (cat !== 'void' && batch.counts[cat] > 0) run(cat);
  pass.setPipeline(pipelines.ring);
  for (const cat of batch.categories) if (batch.counts[cat] > 0) run(cat);
};
