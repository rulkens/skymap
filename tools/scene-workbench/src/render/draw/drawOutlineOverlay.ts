import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { DrawFn } from '../../../../../src/@types/rendering/DrawFn';
import type { OutlineOverlayDef } from '../../../@types/OutlineOverlayDef';
import {
  FLOATS_PER_HANDLE,
  FLOATS_PER_POINT,
  HANDLE_CSS_PX,
  VERTICES_PER_HANDLE,
} from '../data/outlineOverlayLayout';
import { stageOutlineFloats } from '../utils/stageOutlineFloats';

export const drawOutlineOverlay: DrawFn<
  OutlineOverlayDef,
  [ringGroupM: readonly Vec3[], closed: boolean, devicePxPerCssPx: number]
> = (pass, overlay, ringGroupM, closed, devicePxPerCssPx) => {
  const n = ringGroupM.length;
  if (n === 0) return;
  const { device, pipelines, resources } = overlay;

  const edgeCount = closed ? n : n - 1;
  if (edgeCount > 0) {
    const floats = edgeCount * 2 * FLOATS_PER_POINT;
    const stage = stageOutlineFloats(device, resources.stages, 'edges', floats);
    for (let e = 0; e < edgeCount; e++) {
      stage.data.set(ringGroupM[e]!, e * 2 * FLOATS_PER_POINT);
      stage.data.set(ringGroupM[(e + 1) % n]!, (e * 2 + 1) * FLOATS_PER_POINT);
    }
    device.queue.writeBuffer(stage.buffer, 0, stage.data as GPUAllowSharedBufferSource, 0, floats);
    pass.setPipeline(pipelines.edge);
    pass.setVertexBuffer(0, stage.buffer);
    pass.draw(edgeCount * 2);
  }

  const floats = n * FLOATS_PER_HANDLE;
  const stage = stageOutlineFloats(device, resources.stages, 'corners', floats);
  ringGroupM.forEach((cornerM, i) => {
    stage.data.set(cornerM, i * FLOATS_PER_HANDLE);
    stage.data[i * FLOATS_PER_HANDLE + FLOATS_PER_POINT] = HANDLE_CSS_PX * devicePxPerCssPx;
  });
  device.queue.writeBuffer(stage.buffer, 0, stage.data as GPUAllowSharedBufferSource, 0, floats);
  pass.setPipeline(pipelines.handle);
  pass.setVertexBuffer(0, stage.buffer);
  pass.draw(VERTICES_PER_HANDLE, n);
};
