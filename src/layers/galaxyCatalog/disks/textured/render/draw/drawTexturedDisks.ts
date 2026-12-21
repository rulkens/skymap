import type { Mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../../packages/shared/src/@types/math/Vec3';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { DiskInstance } from '../../@types/DiskInstance';
import type { TexturedDiskViews } from '../../@types/TexturedDiskViews';
import type { TexturedDiskDef } from '../../@types/TexturedDiskDef';
import { UNIFORM_SLOT_STRIDE } from '../../../../../../services/gpu/resources/uniformSlotStride';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { FLOATS_PER_INSTANCE } from '../../../quad/data/quadInstanceLayout';
import { TEXTURED_DISK_UNIFORM_LAYOUT } from '../../data/texturedDiskUniformLayout';
import { texturedDiskBindGroup } from '../../utils/texturedDiskBindGroup';

/**
 * The disks into this call's own view slot's uniforms, then one instanced draw. At most
 * `TEXTURED_DISK_MAX_INSTANCES` instances (the planner caps at the atlas slot count). No-op until
 * the atlas and hi-res views are bound. `viewSlot` keeps a sky-capture sweep's several calls in
 * one frame from racing on one buffer.
 */
export const drawTexturedDisks: DrawFn<
  TexturedDiskDef,
  [
    viewProj: Mat4,
    viewportPx: Vec2,
    pxPerRad: number,
    camPos: Readonly<Vec3>,
    focusBindGroup: GPUBindGroup,
    views: TexturedDiskViews,
    instances: ReadonlyArray<DiskInstance>,
    viewSlot: number,
  ]
> = (pass, disks, viewProj, viewportPx, pxPerRad, camPos, focusBindGroup, views, instances, viewSlot) => {
  if (instances.length === 0) return;
  const { device, pipelines, resources } = disks;
  const { uniforms } = resources;
  const offset = viewSlot * UNIFORM_SLOT_STRIDE;
  const bindGroup = texturedDiskBindGroup(disks, views, viewSlot);
  if (bindGroup === null) return;

  writeUniforms(TEXTURED_DISK_UNIFORM_LAYOUT, resources.uniformScratch, {
    cam: { viewProj, viewportPx, pxPerRad },
    camPos,
  });
  device.queue.writeBuffer(uniforms, offset, resources.uniformScratch as GPUAllowSharedBufferSource);

  const data = resources.instanceScratch;
  for (let i = 0; i < instances.length; i++) {
    const ins = instances[i]!;
    const o = i * FLOATS_PER_INSTANCE;
    data[o + 0] = ins.x;
    data[o + 1] = ins.y;
    data[o + 2] = ins.z;
    data[o + 3] = ins.sizeWorld;
    data[o + 4] = ins.u0;
    data[o + 5] = ins.v0;
    data[o + 6] = ins.u1;
    data[o + 7] = ins.v1;
    data[o + 8] = ins.axisRatio;
    data[o + 9] = ins.positionAngleDeg;
    data[o + 10] = ins.fadeAlpha;
    data[o + 11] = 0;
    // Layer index (negative = atlas only) and crossfade, then the calibrated nucleus offset the
    // vertex stage subtracts from each corner (local corner frame, [0, 0] = centred).
    data[o + 12] = ins.hiResLayerIdx;
    data[o + 13] = ins.hiResCrossfadeAlpha;
    data[o + 14] = ins.nucleusOffset[0];
    data[o + 15] = ins.nucleusOffset[1];
  }
  device.queue.writeBuffer(
    resources.instances,
    0,
    data as GPUAllowSharedBufferSource,
    0,
    instances.length * FLOATS_PER_INSTANCE,
  );

  pass.setPipeline(pipelines.disk);
  pass.setBindGroup(0, bindGroup);
  pass.setBindGroup(1, focusBindGroup);
  pass.setVertexBuffer(0, resources.instances);
  pass.draw(6, instances.length);
};
