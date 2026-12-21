import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { ProceduralDiskDef } from '../../@types/ProceduralDiskDef';
import type { ProceduralDiskFrame } from '../../@types/ProceduralDiskFrame';
import type { ProceduralDiskInstance } from '../../@types/ProceduralDiskInstance';
import { cachedBindGroup } from '../../../../../../services/gpu/resources/cachedBindGroup';
import { uploadProceduralInstances } from '../../utils/uploadProceduralInstances';
import { writeProceduralDiskUniforms } from '../../utils/writeProceduralDiskUniforms';
import { PROCEDURAL_DISK_LAYOUT } from '../layouts/proceduralDiskLayout';

/** One instanced draw over `instances`; no-op when empty. */
export const drawProceduralDisks: DrawFn<
  ProceduralDiskDef,
  [frame: ProceduralDiskFrame, instances: ReadonlyArray<ProceduralDiskInstance>]
> = (pass, disks, frame, instances) => {
  if (instances.length === 0) return;
  const { device, pipelines, resources } = disks;
  writeProceduralDiskUniforms(device, resources.uniforms, resources.scratch, frame);
  const buffer = uploadProceduralInstances(
    device,
    resources.instances,
    resources.packed,
    instances,
    frame.pickCodeOf,
  );
  pass.setPipeline(pipelines.disk);
  pass.setBindGroup(0, cachedBindGroup(device, PROCEDURAL_DISK_LAYOUT, resources.uniforms));
  pass.setBindGroup(1, frame.focusBindGroup);
  pass.setVertexBuffer(0, buffer);
  pass.draw(6, instances.length);
};
