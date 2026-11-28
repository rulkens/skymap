import ciliaryFragmentCode from '../../../../../services/gpu/shaders/eye/ciliaryFragment.wesl?static';
import vertexCiliaryCode from '../../../../../services/gpu/shaders/eye/vertexCiliary.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { ciliaryProcessCoords } from '../../utils/mesh/ciliaryProcessCoords';
import { oraSerrataZMm } from '../../utils/mesh/oraSerrataZMm';
import { mergeMeshParts } from '../../utils/mergeMeshParts';

/** The ciliary body: its processes are geometry, shaded by their height above the floor (the file's
 * uv, `ciliaryProcessCoords`) in shaders/eye/ciliaryFragment.wesl, told the ora serrata from the
 * retina's rim; both faces drawn, the back ones being a process's inside seen through a cut. */
export function createCiliaryDraw({
  device,
  geometry,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.ciliary;
  if (surfaces.length === 0) return { draw() {}, meshes: [], twoSided: true, destroy() {} };
  const ciliaryPipeline = pipeline(
    'eye-ciliary',
    ciliaryFragmentCode,
    { ORA_Z_MM: oraSerrataZMm(geometry.surfaces) },
    'none',
    vertexCiliaryCode,
    { fibres: true },
  );
  const mesh = uploadMesh('eye-ciliary', mergeMeshParts(surfaces));
  const coords = ciliaryProcessCoords(surfaces);
  const processes = device.createBuffer({
    label: 'eye-ciliary-processes',
    size: coords.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(processes, 0, coords);
  return {
    draw(pass) {
      pass.setVertexBuffer(2, processes);
      drawEyeMesh(pass, ciliaryPipeline, mesh);
    },
    meshes: [mesh],
    twoSided: true,
    destroy() {
      processes.destroy();
      for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
