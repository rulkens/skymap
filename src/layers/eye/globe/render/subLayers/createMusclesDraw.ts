import muscleFragmentCode from '../../../../../services/gpu/shaders/eye/muscleFragment.wesl?static';
import pulleyFragmentCode from '../../../../../services/gpu/shaders/eye/pulleyFragment.wesl?static';
import vertexFibreCode from '../../../../../services/gpu/shaders/eye/vertexFibre.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_MUSCLE_BELLY_MATERIAL } from '../../data/eyeGlbNodes.constants';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { muscleFibreFrames } from '../../utils/mesh/muscleFibreFrames';

/** The extraocular muscles, belly and tendon as one mesh whose fibre frame (from the file's uv)
 * blends one into the other (shaders/eye/muscleFragment.wesl), and the trochlea and annulus, which
 * carry no uv, as plain fibrous connective tissue (pulleyFragment.wesl). */
export function createMusclesDraw({
  device,
  geometry,
  pipeline,
  uploadMesh,
}: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = geometry.surfaces.muscles;
  const muscles = surfaces.filter((surface) => surface.uvs !== null);
  const pulleys = surfaces.filter((surface) => surface.uvs === null);
  const muscleMesh =
    muscles.length === 0 ? null : uploadMesh('eye-muscles', mergeMeshParts(muscles));
  const pulleyMesh =
    pulleys.length === 0 ? null : uploadMesh('eye-pulleys', mergeMeshParts(pulleys));
  const frames =
    muscles.length === 0 ? null : muscleFibreFrames(muscles, EYE_MUSCLE_BELLY_MATERIAL);
  const fibreBuffer =
    frames === null
      ? null
      : device.createBuffer({
          label: 'eye-muscles-fibres',
          size: frames.byteLength,
          usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
  if (fibreBuffer !== null && frames !== null) device.queue.writeBuffer(fibreBuffer, 0, frames);
  const musclePipeline =
    muscleMesh &&
    pipeline('eye-muscles', muscleFragmentCode, undefined, 'back', vertexFibreCode, {
      fibres: true,
    });
  const pulleyPipeline = pulleyMesh && pipeline('eye-pulleys', pulleyFragmentCode);
  const meshes = [muscleMesh, pulleyMesh].filter((mesh) => mesh !== null);
  return {
    draw(pass) {
      if (muscleMesh && musclePipeline && fibreBuffer) {
        pass.setVertexBuffer(2, fibreBuffer);
        drawEyeMesh(pass, musclePipeline, muscleMesh);
      }
      if (pulleyMesh && pulleyPipeline) drawEyeMesh(pass, pulleyPipeline, pulleyMesh);
    },
    meshes,
    twoSided: false,
    destroy() {
      fibreBuffer?.destroy();
      for (const mesh of meshes) for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
