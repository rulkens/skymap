import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { DrawFn } from '../../../../../src/@types/rendering/DrawFn';
import type { OutlineOverlayDef } from '../../../@types/OutlineOverlayDef';
import {
  FLOATS_PER_HANDLE,
  FLOATS_PER_POINT,
  HANDLE_CSS_PX,
  VERTICES_PER_HANDLE,
} from '../data/outlineOverlayLayout.constants';
import { ensureBufferBytes } from '../../../../../src/services/gpu/resources/ensureBufferBytes';
import { scratchFloats } from '../../../../../src/services/gpu/resources/scratchFloats';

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
    const data = scratchFloats(device, resources.edgeFloats, floats);
    const buffer = ensureBufferBytes(
      device,
      resources.edges,
      floats * Float32Array.BYTES_PER_ELEMENT,
    );
    for (let e = 0; e < edgeCount; e++) {
      data.set(ringGroupM[e]!, e * 2 * FLOATS_PER_POINT);
      data.set(ringGroupM[(e + 1) % n]!, (e * 2 + 1) * FLOATS_PER_POINT);
    }
    device.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource, 0, floats);
    pass.setPipeline(pipelines.edge);
    pass.setVertexBuffer(0, buffer);
    pass.draw(edgeCount * 2);
  }

  const floats = n * FLOATS_PER_HANDLE;
  const data = scratchFloats(device, resources.cornerFloats, floats);
  const buffer = ensureBufferBytes(
    device,
    resources.corners,
    floats * Float32Array.BYTES_PER_ELEMENT,
  );
  ringGroupM.forEach((cornerM, i) => {
    data.set(cornerM, i * FLOATS_PER_HANDLE);
    data[i * FLOATS_PER_HANDLE + FLOATS_PER_POINT] = HANDLE_CSS_PX * devicePxPerCssPx;
  });
  device.queue.writeBuffer(buffer, 0, data as GPUAllowSharedBufferSource, 0, floats);
  pass.setPipeline(pipelines.handle);
  pass.setVertexBuffer(0, buffer);
  pass.draw(VERTICES_PER_HANDLE, n);
};
