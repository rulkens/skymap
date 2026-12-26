import type { Mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../../packages/shared/src/@types/math/Vec3';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { DiskInstance } from '../../@types/DiskInstance';
import type { TexturedDiskViews } from '../../@types/TexturedDiskViews';
import type { TexturedDiskDef } from '../../@types/TexturedDiskDef';
import { UNIFORM_SLOT_STRIDE } from '../../../../../../services/gpu/resources/uniformSlotStride';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { writeVertices } from '../../../../../../utils/gpu/writeVertices';
import { TEXTURED_DISK_VERTEX_LAYOUT } from '../layouts/texturedDiskVertexLayout';
import { TEXTURED_DISK_UNIFORM_LAYOUT } from '../uniforms/texturedDiskUniforms';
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
> = (
  pass,
  disks,
  viewProj,
  viewportPx,
  pxPerRad,
  camPos,
  focusBindGroup,
  views,
  instances,
  viewSlot,
) => {
  if (instances.length === 0) return;
  const { device, pipelines, resources } = disks;
  const { uniforms } = resources;
  const offset = viewSlot * UNIFORM_SLOT_STRIDE;
  const bindGroup = texturedDiskBindGroup(disks, views, viewSlot);
  if (bindGroup === null) return;

  writeUniformBuffer(
    device,
    uniforms,
    TEXTURED_DISK_UNIFORM_LAYOUT,
    {
      cam: { viewProj, viewportPx, pxPerRad },
      camPos,
    },
    offset,
  );

  const { posSize, uvRect, orient, hiRes } = resources;
  for (let i = 0; i < instances.length; i++) {
    const ins = instances[i]!;
    const o = 4 * i;
    posSize[o] = ins.x;
    posSize[o + 1] = ins.y;
    posSize[o + 2] = ins.z;
    posSize[o + 3] = ins.sizeWorld;
    uvRect[o] = ins.u0;
    uvRect[o + 1] = ins.v0;
    uvRect[o + 2] = ins.u1;
    uvRect[o + 3] = ins.v1;
    orient[o] = ins.axisRatio;
    orient[o + 1] = ins.positionAngleDeg;
    orient[o + 2] = ins.fadeAlpha;
    orient[o + 3] = ins.photoNorthUp ? 1 : 0;
    // Layer index (negative = atlas only) and crossfade, then the calibrated nucleus offset the
    // vertex stage subtracts from each corner (local corner frame, [0, 0] = centred).
    hiRes[o] = ins.hiResLayerIdx;
    hiRes[o + 1] = ins.hiResCrossfadeAlpha;
    hiRes[o + 2] = ins.nucleusOffset[0];
    hiRes[o + 3] = ins.nucleusOffset[1];
  }
  writeVertices(
    device,
    resources.instances,
    TEXTURED_DISK_VERTEX_LAYOUT,
    { posSize, uvRect, orient, hiRes },
    instances.length,
  );

  pass.setPipeline(pipelines.disk);
  pass.setBindGroup(0, bindGroup);
  pass.setBindGroup(1, focusBindGroup);
  pass.setVertexBuffer(0, resources.instances);
  pass.draw(6, instances.length);
};
