import muscleFragmentCode from '../../../../../services/gpu/shaders/eye/muscleFragment.wesl?static';
import muscleWallFragmentCode from '../../../../../services/gpu/shaders/eye/muscleWallFragment.wesl?static';
import pulleyFragmentCode from '../../../../../services/gpu/shaders/eye/pulleyFragment.wesl?static';
import vertexFibreCode from '../../../../../services/gpu/shaders/eye/vertexFibre.wesl?static';
import vertexOccludedCode from '../../../../../services/gpu/shaders/eye/vertexOccluded.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_MUSCLE_BELLY_MATERIAL } from '../../data/eyeGlbNodes.constants';
import { EYE_MUSCLE_DETAIL_FILE } from '../../data/eyeAssetFiles.constants';
import { loadEyeDataMap } from '../../load/loadEyeDataMap';
import { drawEyeMesh } from '../../utils/drawEyeMesh';
import { mergeMeshParts } from '../../utils/mergeMeshParts';
import { muscleFarEndMm } from '../../utils/mesh/muscleFarEndMm';
import { muscleFibreFrames } from '../../utils/mesh/muscleFibreFrames';
import { nerveEndConstants } from '../../utils/mesh/nerveEndConstants';
import { surfaceOcclusion } from '../../utils/mesh/surfaceOcclusion';
import { tendonMelt } from '../../utils/mesh/tendonMelt';
import { uploadVertexBuffer } from '../../utils/mesh/uploadVertexBuffer';

// Vertex buffer slots past position and normal (`EyePipelineVariant`): the muscles' fibre frame,
// melt, occlusion and distance to the far end; the pulleys' occlusion.
const FIBRE_SLOT = 2;
const MELT_SLOT = 3;
const MUSCLE_OCCLUSION_SLOT = 4;
const FAR_END_SLOT = 5;
const PULLEY_OCCLUSION_SLOT = 2;

/** The extraocular muscles, belly and tendon as one mesh whose fibre frame (from the file's uv)
 * blends one into the other (shaders/eye/muscleFragment.wesl), their insertions melted into the
 * sclera (`tendonMelt`, which keeps the vertex order the occlusion follows), and the trochlea and
 * annulus, which carry no uv, as plain fibrous connective tissue (pulleyFragment.wesl). All
 * dimmed by their baked occlusion. The muscles' fine-detail map (group 1) is fetched on the first
 * draw, a flat stand-in bound until it lands.
 * Their far ends dissolve (`muscleFarEndMm`, the annulus with the nerve's), so the muscles draw
 * their own back faces (muscleWallFragment.wesl), which fade with them: down a dissolving end the
 * solid's section, under a cut the inner wall; the renderer draws the pulleys' inner walls. */
export function createMusclesDraw({
  device,
  geometry,
  pipeline,
  uploadMesh,
  textureSlot,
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
  const fibreBuffer =
    frames === null ? null : uploadVertexBuffer(device, 'eye-muscles-fibres', frames);
  const meltBuffer =
    melted === null ? null : uploadVertexBuffer(device, 'eye-muscles-melt', melted.melt);
  const muscleOcclusion =
    muscleMesh && uploadVertexBuffer(device, 'eye-muscles-occlusion', surfaceOcclusion(muscles));
  const farEndBuffer =
    frames === null
      ? null
      : uploadVertexBuffer(device, 'eye-muscles-far-end', muscleFarEndMm(muscles, frames));
  const pulleyOcclusion =
    pulleyMesh && uploadVertexBuffer(device, 'eye-pulleys-occlusion', surfaceOcclusion(pulleys));
  const detailLayout = device.createBindGroupLayout({
    label: 'eye-muscle-detail-layout',
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const detailSampler = device.createSampler({
    label: 'eye-muscle-detail-sampler',
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
    maxAnisotropy: 8, // the map is stretched along the fibres and seen at a slant round the belly
  });
  // Until the map lands: one flat texel (128 is a zero slope), no creases, no glints.
  const detailStandIn = device.createTexture({
    label: 'eye-muscle-detail-stand-in',
    size: [1, 1],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture(
    { texture: detailStandIn },
    new Uint8Array([128, 128, 0, 0]),
    {},
    [1, 1],
  );
  const detailGroupOf = (texture: GPUTexture): GPUBindGroup =>
    device.createBindGroup({
      label: 'eye-muscle-detail-group',
      layout: detailLayout,
      entries: [
        { binding: 0, resource: texture.createView() },
        { binding: 1, resource: detailSampler },
      ],
    });
  const detail = textureSlot('eye-muscle-detail', detailStandIn, (signal) =>
    loadEyeDataMap(device, EYE_MUSCLE_DETAIL_FILE, 'eye-muscle-detail', signal),
  );
  let boundDetail = detailStandIn;
  let detailGroup = detailGroupOf(boundDetail);
  const wallVariant = { fibres: true, melt: true, occluded: true, farEnd: true };
  const muscleVariant = { ...wallVariant, ownGroup: detailLayout };
  // Front faces only: the back faces are the walls' pass, drawn after, so most fail the depth test.
  const musclePipeline =
    muscleMesh &&
    pipeline('eye-muscles', muscleFragmentCode, undefined, 'back', vertexFibreCode, muscleVariant);
  const wallPipeline =
    muscleMesh &&
    pipeline(
      'eye-muscle-walls',
      muscleWallFragmentCode,
      undefined,
      'front',
      vertexFibreCode,
      wallVariant,
    );
  const pulleyPipeline =
    pulleyMesh &&
    pipeline(
      'eye-pulleys',
      pulleyFragmentCode,
      nerveEndConstants(geometry.opticNerve),
      'back',
      vertexOccludedCode,
      { occluded: true },
    );
  const meshes = [muscleMesh, pulleyMesh].filter((mesh) => mesh !== null);
  return {
    draw(pass) {
      if (
        muscleMesh &&
        musclePipeline &&
        fibreBuffer &&
        meltBuffer &&
        muscleOcclusion &&
        farEndBuffer
      ) {
        if (detail.texture() !== boundDetail) {
          boundDetail = detail.texture();
          detailGroup = detailGroupOf(boundDetail);
        }
        pass.setBindGroup(1, detailGroup);
        pass.setVertexBuffer(FIBRE_SLOT, fibreBuffer);
        pass.setVertexBuffer(MELT_SLOT, meltBuffer);
        pass.setVertexBuffer(MUSCLE_OCCLUSION_SLOT, muscleOcclusion);
        pass.setVertexBuffer(FAR_END_SLOT, farEndBuffer);
        drawEyeMesh(pass, musclePipeline, muscleMesh);
        if (wallPipeline) drawEyeMesh(pass, wallPipeline, muscleMesh);
      }
      if (pulleyMesh && pulleyPipeline && pulleyOcclusion) {
        pass.setVertexBuffer(PULLEY_OCCLUSION_SLOT, pulleyOcclusion);
        drawEyeMesh(pass, pulleyPipeline, pulleyMesh);
      }
    },
    meshes: pulleyMesh ? [pulleyMesh] : [],
    twoSided: false,
    loading: detail.loading,
    destroy() {
      detail.destroy();
      fibreBuffer?.destroy();
      meltBuffer?.destroy();
      muscleOcclusion?.destroy();
      farEndBuffer?.destroy();
      pulleyOcclusion?.destroy();
      for (const mesh of meshes) for (const buffer of mesh.buffers) buffer.destroy();
    },
  };
}
