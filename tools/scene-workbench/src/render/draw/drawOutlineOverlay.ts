import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { DrawFn } from '../../../../../src/@types/rendering/DrawFn';
import { writeVertices } from '../../../../../src/utils/gpu/writeVertices';
import type { OutlineOverlayDef } from '../../../@types/OutlineOverlayDef';
import {
  HANDLE_CSS_PX,
  MAX_OUTLINE_CORNERS,
  VERTICES_PER_HANDLE,
} from '../data/outlineOverlayLayout.constants';
import { OUTLINE_EDGE_VERTEX_LAYOUT } from '../layouts/outlineEdgeVertexLayout';
import { OUTLINE_HANDLE_VERTEX_LAYOUT } from '../layouts/outlineHandleVertexLayout';

export const drawOutlineOverlay: DrawFn<
  OutlineOverlayDef,
  [ringGroupM: readonly Vec3[], closed: boolean, devicePxPerCssPx: number]
> = (pass, overlay, ringGroupM, closed, devicePxPerCssPx) => {
  const n = Math.min(ringGroupM.length, MAX_OUTLINE_CORNERS);
  if (n === 0) return;
  const { device, pipelines, resources } = overlay;
  const { edges, edgePosition, corners, cornerPosition, handlePx } = resources;

  const edgeCount = closed ? n : n - 1;
  if (edgeCount > 0) {
    for (let e = 0; e < edgeCount; e++) {
      edgePosition.set(ringGroupM[e]!, e * 2 * 3);
      edgePosition.set(ringGroupM[(e + 1) % n]!, (e * 2 + 1) * 3);
    }
    writeVertices(
      device,
      edges,
      OUTLINE_EDGE_VERTEX_LAYOUT[0],
      { positionM: edgePosition },
      edgeCount * 2,
    );
    pass.setPipeline(pipelines.edge);
    pass.setVertexBuffer(0, edges);
    pass.draw(edgeCount * 2);
  }

  for (let i = 0; i < n; i++) {
    cornerPosition.set(ringGroupM[i]!, i * 3);
    handlePx[i] = HANDLE_CSS_PX * devicePxPerCssPx;
  }
  writeVertices(
    device,
    corners,
    OUTLINE_HANDLE_VERTEX_LAYOUT[0],
    { cornerM: cornerPosition, handlePx },
    n,
  );
  pass.setPipeline(pipelines.handle);
  pass.setVertexBuffer(0, corners);
  pass.draw(VERTICES_PER_HANDLE, n);
};
