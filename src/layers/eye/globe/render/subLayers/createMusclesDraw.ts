import muscleFragmentCode from '../../../../../services/gpu/shaders/eye/muscleFragment.wesl?static';
import pulleyFragmentCode from '../../../../../services/gpu/shaders/eye/pulleyFragment.wesl?static';
import vertexFibreCode from '../../../../../services/gpu/shaders/eye/vertexFibre.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_MUSCLE_BELLY_MATERIAL } from '../../data/eyeGlbNodes.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { muscleFibreFrames } from '../../utils/mesh/muscleFibreFrames';
import { tendonMelt } from '../../utils/mesh/tendonMelt';

/** The extraocular muscles, belly and tendon as one mesh whose fibre frame (from the file's uv)
 * blends one into the other (shaders/eye/muscleFragment.wesl), their insertions melted into the
 * sclera (`tendonMelt`), and the trochlea and annulus, which carry no uv, as plain fibrous
 * connective tissue (pulleyFragment.wesl). */
export function createMusclesDraw({
  device,
  geometry,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.muscles;
  const muscles = surfaces.filter((surface) => surface.uvs !== null);
  const pulleys = surfaces.filter((surface) => surface.uvs === null);
  const frames =
    muscles.length === 0 ? null : muscleFibreFrames(muscles, EYE_MUSCLE_BELLY_MATERIAL);
  const melted = frames === null ? null : tendonMelt(muscles, frames, geometry.sclera);
  const muscleMesh = melted === null ? null : uploadMesh('eye-muscles', melted.part);
  const pulleyMesh =
    pulleys.length === 0 ? null : uploadMesh('eye-pulleys', mergeMeshParts(pulleys));
  const vertexBuffer = (label: string, data: Float32Array) => {
    const buffer = device.createBuffer({
      label,
      size: data.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const fibreBuffer = frames === null ? null : vertexBuffer('eye-muscles-fibres', frames);
  const meltBuffer = melted === null ? null : vertexBuffer('eye-muscles-melt', melted.melt);
  const musclePipeline =
    muscleMesh &&
    pipeline('eye-muscles', muscleFragmentCode, undefined, 'back', vertexFibreCode, {
      fibres: true,
      melt: true,
    });
  const pulleyPipeline = pulleyMesh && pipeline('eye-pulleys', pulleyFragmentCode);
  const meshes = [muscleMesh, pulleyMesh].filter((mesh) => mesh !== null);
  return {
    draw(pass) {
      if (muscleMesh && musclePipeline && fibreBuffer && meltBuffer) {
        pass.setVertexBuffer(2, fibreBuffer);
        pass.setVertexBuffer(3, meltBuffer);
        drawEyeMesh(pass, musclePipeline, muscleMesh);
      }
      if (pulleyMesh && pulleyPipeline) drawEyeMesh(pass, pulleyPipeline, pulleyMesh);
    },
    meshes,
    twoSided: false,
    destroy() {
      fibreBuffer?.destroy();
      meltBuffer?.destroy();
      for (const mesh of meshes) for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
