import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { ProceduralDiskFrame } from '../../@types/ProceduralDiskFrame';
import type { ProceduralDiskInstance } from '../../@types/ProceduralDiskInstance';
import type { ProceduralDiskPickDef } from '../../@types/ProceduralDiskPickDef';
import { cachedBindGroup } from '../../../../../../services/gpu/resources/cachedBindGroup';
import { uploadProceduralInstances } from '../../utils/uploadProceduralInstances';
import { writeProceduralDiskUniforms } from '../../utils/writeProceduralDiskUniforms';
import { PROCEDURAL_DISK_LAYOUT } from '../layouts/proceduralDiskLayout';

/**
 * The pick pass's disks, from `frame`'s camera (the frame being picked). Group 1 is the shared
 * focus uniform; the disk and its companion point carry the same packed id, so overlap is harmless.
 */
export const drawProceduralDiskPick: DrawFn<
  ProceduralDiskPickDef,
  [frame: ProceduralDiskFrame, instances: ReadonlyArray<ProceduralDiskInstance>]
> = (pass, pick, frame, instances) => {
  if (instances.length === 0) return;
  const { device, pipelines, resources } = pick;
  writeProceduralDiskUniforms(device, resources.uniforms, resources.scratch, frame);
  const buffer = uploadProceduralInstances(
    device,
    resources.instances,
    resources.packed,
    instances,
    frame.pickCodeOf,
  );
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, cachedBindGroup(device, PROCEDURAL_DISK_LAYOUT, resources.uniforms));
  pass.setBindGroup(1, frame.focusBindGroup);
  pass.setVertexBuffer(0, buffer);
  pass.draw(6, instances.length);
};
