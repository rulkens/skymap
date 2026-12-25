import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { ProceduralDiskFrame } from '../../@types/ProceduralDiskFrame';
import type { ProceduralDiskInstance } from '../../@types/ProceduralDiskInstance';
import type { ProceduralDiskPickDef } from '../../@types/ProceduralDiskPickDef';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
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
  writeProceduralDiskUniforms(device, resources.uniforms, frame);
  const buffer = uploadProceduralInstances(
    device,
    resources.instances,
    resources.columns,
    instances.map((ins) => {
      const placed = ins.pickPlacement;
      if (placed === undefined) return ins;
      const { sizeWorld, axisRatio, positionAngleDeg } = placed;
      return { ...ins, sizeWorldMpc: sizeWorld, axisRatio, positionAngleDeg };
    }),
    frame.pickCodeOf,
  );
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, bindGroup(device, PROCEDURAL_DISK_LAYOUT, { uniforms: resources.uniforms }));
  pass.setBindGroup(1, frame.focusBindGroup);
  pass.setVertexBuffer(0, buffer);
  pass.draw(6, instances.length);
};
