import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { DrawFn } from '../../../../../src/@types/rendering/DrawFn';
import { columnsFor } from '../../../../../src/services/gpu/resources/columnsFor';
import { ensureBufferBytes } from '../../../../../src/services/gpu/resources/ensureBufferBytes';
import { writeVertices } from '../../../../../src/utils/gpu/writeVertices';
import type { OutlineOverlayDef } from '../../../@types/OutlineOverlayDef';
import { HANDLE_CSS_PX, VERTICES_PER_HANDLE } from '../data/outlineOverlayLayout.constants';
import { OUTLINE_EDGE_VERTEX_LAYOUT } from '../layouts/outlineEdgeVertexLayout';
import { OUTLINE_HANDLE_VERTEX_LAYOUT } from '../layouts/outlineHandleVertexLayout';

export const drawOutlineOverlay: DrawFn<
  OutlineOverlayDef,
  [ringGroupM: readonly Vec3[], closed: boolean, devicePxPerCssPx: number]
> = (pass, overlay, ringGroupM, closed, devicePxPerCssPx) => {
  const n = ringGroupM.length;
  if (n === 0) return;
  const { device, pipelines, resources } = overlay;

  const edgeCount = closed ? n : n - 1;
  if (edgeCount > 0) {
    const layout = OUTLINE_EDGE_VERTEX_LAYOUT[0];
    const ends = edgeCount * 2;
    const columns = columnsFor(device, resources.edgeColumns, ends);
    for (let e = 0; e < edgeCount; e++) {
      columns.positionM.set(ringGroupM[e]!, e * 2 * 3);
      columns.positionM.set(ringGroupM[(e + 1) % n]!, (e * 2 + 1) * 3);
    }
    const buffer = ensureBufferBytes(device, resources.edges, ends * layout.arrayStride);
    writeVertices(device, buffer, layout, columns, ends);
    pass.setPipeline(pipelines.edge);
    pass.setVertexBuffer(0, buffer);
    pass.draw(ends);
  }

  const layout = OUTLINE_HANDLE_VERTEX_LAYOUT[0];
  const columns = columnsFor(device, resources.cornerColumns, n);
  for (let i = 0; i < n; i++) {
    columns.cornerM.set(ringGroupM[i]!, i * 3);
    columns.handlePx[i] = HANDLE_CSS_PX * devicePxPerCssPx;
  }
  const buffer = ensureBufferBytes(device, resources.corners, n * layout.arrayStride);
  writeVertices(device, buffer, layout, columns, n);
  pass.setPipeline(pipelines.handle);
  pass.setVertexBuffer(0, buffer);
  pass.draw(VERTICES_PER_HANDLE, n);
};
