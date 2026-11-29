/**
 * createEyeRenderer — the photoreal eye from outside, drawn as the sub-layers of `EYE_SUB_LAYERS`
 * (subLayers/) over one shared bind group. Of the globe only the sclera and the cornea front are
 * meshes: everything behind the cornea is traced in its fragment, because from outside the iris is
 * only ever seen through the cornea, along a refracted ray the iris mesh's screen position cannot
 * give; through the pupil the ray meets the margin's roll or the lens front (io.wesl). The view's
 * pupil radius reshapes the iris each draw (`pupilRemap`). The light is the analytic windows or an
 * HDR environment cube (`setLight`). A cut (`clipPlane`) also draws the back faces, as inner walls,
 * and the tissue it exposes (`createCutFaceDraw`).
 * The inner parts' meshes (retina, iris, lens…) are two-sided and only show through a cut.
 * Uniform layout: shaders/eye/io.wesl.
 */

import vertexCode from '../../../../services/gpu/shaders/eye/vertex.wesl?static';
import innerWallFragmentCode from '../../../../services/gpu/shaders/eye/innerWallFragment.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import { generateMipChain, mipLevelCount } from '../../../../services/gpu/lib/generateMipChain';
import type { EyeDrawFlags } from '../@types/subLayers/EyeDrawFlags';
import type { EyeEnvironment } from '../../../../@types/eye/EyeEnvironment';
import type { EyeGeometry } from '../@types/geometry/EyeGeometry';
import type { EyeGpuMesh } from '../@types/EyeGpuMesh';
import type { EyeMaps } from '../@types/EyeMaps';
import type { EyeMeshPart } from '../../../../@types/eye/EyeMeshPart';
import type { EyeNerveSheathChart } from '../@types/EyeNerveSheathChart';
import type { EyeRenderer } from '../@types/EyeRenderer';
import type { EyeRendererOptions } from '../../../../@types/eye/EyeRendererOptions';
import type { EyeRetinaMaterial } from '../@types/EyeRetinaMaterial';
import type { EyeRetinaOctLayers } from '../@types/retinaOct/EyeRetinaOctLayers';
import type { EyeSubLayerFactory } from '../@types/subLayers/EyeSubLayerFactory';
import type { EyeTextureSlot } from '../@types/EyeTextureSlot';
import type { EyeSubLayerId } from '../@types/subLayers/EyeSubLayerId';
import type { EyePipelineVariant } from '../@types/subLayers/EyePipelineVariant';
import type { EyeView } from '../../../../@types/eye/EyeView';
import {
  BLUE_NOISE_MASK_SIZE,
  BLUE_NOISE_MASK_SLICES,
} from '../../../../data/volume/blueNoiseMask';
import { EYE_SUB_LAYERS } from '../data/eyeSubLayers.constant';
import { EYE_END_FADE_MM } from '../data/eyeEndFadeMm.constant';
import { createEyeTextureSlot } from '../load/createEyeTextureSlot';
import { EYE_FOVEA_DETAIL_FILE } from '../data/eyeAssetFiles.constants';
import { loadEyeDataMap } from '../load/loadEyeDataMap';
import { isCut } from '../utils/cutFace/isCut';
import { nerveEndConstants } from '../utils/mesh/nerveEndConstants';
import { EYE_CUT_EDGES } from '../data/cutFace/eyeCutEdges.constant';
import { EYE_TISSUES } from '../data/cutFace/eyeTissues.constant';
import { environmentIrradianceTerms } from '../../../../utils/eye/environmentIrradianceTerms';
import { irisRemapTables } from '../utils/irisRemapTables';
import { ENVIRONMENT_MEAN_RADIANCE } from '../../../../data/eye/environmentMeanRadiance.constant';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { pupilRemap } from '../utils/pupilRemap';
import { uploadEnvironmentCube } from '../../../../utils/eye/uploadEnvironmentCube';
import { lensEllipsoidConstants } from '../utils/lensEllipsoidConstants';
import { refractionConstants } from '../utils/refractionConstants';
import { createEyeballDraw } from './subLayers/createEyeballDraw';
import { createMusclesDraw } from './subLayers/createMusclesDraw';
import { createRetinaDraw } from './subLayers/createRetinaDraw';
import { createCiliaryDraw } from './subLayers/createCiliaryDraw';
import { createIrisDraw } from './subLayers/createIrisDraw';
import { createLensDraw } from './subLayers/createLensDraw';
import { createRetinaLayersDraw } from './subLayers/createRetinaLayersDraw';
import { retinaLayersDrawn } from '../utils/retinaOct/retinaLayersDrawn';
import { createCutFaceDraw } from './createCutFaceDraw';
import { drawEyeMesh } from '../utils/drawEyeMesh';
import { writeTissueWindow } from '../utils/tissueWindow/writeTissueWindow';
import { TISSUE_WINDOW_BYTES } from '../data/tissueWindow/tissueWindowLayout.constants';
import {
  CAMERA_POS_OFFSET_FLOATS,
  CLIP_PLANE_OFFSET_FLOATS,
  CUT_EDGE_OFFSET_FLOATS,
  END_FADE_OFFSET_FLOATS,
  ENV_IRRADIANCE_OFFSET_FLOATS,
  ENV_LIGHT_OFFSET_FLOATS,
  EYE_UNIFORMS_BYTES,
  FLOATS_PER_SEGMENT,
  IRIS_MARGIN_OFFSET_FLOATS,
  IRIS_SEGMENTS_OFFSET_FLOATS,
  LENS_FRONT_OFFSET_FLOATS,
  PUPIL_OFFSET_FLOATS,
  VIEW_PROJ_OFFSET_FLOATS,
} from '../../../../data/eye/eyeUniformsLayout.constants';

const NO_CUT = [0, 0, 0, 0] as const;
// tissueWindow.wesl's `tissueWindow`, beside the uniforms: `EyeUniforms` has no lane to spare.
const TISSUE_WINDOW_BINDING = 11;
const PREMULTIPLIED_OVER: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
};
const VEC3_BYTES = 12;
const VEC2_BYTES = 8;
const F32_BYTES = 4;

// A new sub-layer is a row in EYE_SUB_LAYERS, a file in subLayers/ and an entry here.
const SUB_LAYER_FACTORIES: Record<EyeSubLayerId, EyeSubLayerFactory> = {
  eyeball: createEyeballDraw,
  muscles: createMusclesDraw,
  retina: createRetinaDraw,
  ciliary: createCiliaryDraw,
  iris: createIrisDraw,
  lens: createLensDraw,
  retinaLayers: createRetinaLayersDraw,
};
const DEFAULT_FLAGS: EyeDrawFlags = {
  subLayers: Object.fromEntries(EYE_SUB_LAYERS.map((row) => [row.id, row.default])) as Record<
    EyeSubLayerId,
    boolean
  >,
};

export function createEyeRenderer(
  device: GPUDevice,
  options: EyeRendererOptions,
  geometry: EyeGeometry,
  maps: EyeMaps,
  retinaMaterial: EyeRetinaMaterial,
  blueNoiseMask: ArrayBuffer,
  retinaOct: EyeRetinaOctLayers,
  nerveSheathChart: EyeNerveSheathChart,
  requestRender: () => void,
): EyeRenderer {
  const vertexModule = createShaderModuleWithDevLog(device, vertexCode, 'eye-vertex');
  const bindGroupLayout = device.createBindGroupLayout({
    label: 'eye-bind-group-layout',
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {} },
      // The iris map: the iris mesh's vertex stage reads the pupil's edge off it too.
      { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: 'cube' } },
      { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 8, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 9, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 10, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: TISSUE_WINDOW_BINDING, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
    ],
  });
  const layout = device.createPipelineLayout({
    label: 'eye-pipeline-layout',
    bindGroupLayouts: [bindGroupLayout],
  });
  const descriptorFor = (
    label: string,
    fragmentCode: string,
    constants?: Record<string, number>,
    cullMode: GPUCullMode = 'back',
    ownVertexCode?: string,
    variant: EyePipelineVariant = {},
  ): GPURenderPipelineDescriptor => ({
    label,
    layout: variant.ownGroup
      ? device.createPipelineLayout({
          label: `${label}-layout`,
          bindGroupLayouts: [bindGroupLayout, variant.ownGroup],
        })
      : layout,
    vertex: {
      module:
        ownVertexCode === undefined
          ? vertexModule
          : createShaderModuleWithDevLog(device, ownVertexCode, `${label}-vertex`),
      entryPoint: 'vs',
      buffers: [
        ...(variant.fibres ? [0, 1, 2] : [0, 1]).map((location) => ({
          arrayStride: VEC3_BYTES,
          attributes: [{ shaderLocation: location, offset: 0, format: 'float32x3' as const }],
        })),
        ...(variant.melt
          ? [
              {
                arrayStride: F32_BYTES,
                attributes: [{ shaderLocation: 3, offset: 0, format: 'float32' as const }],
              },
            ]
          : []),
        ...(variant.occluded
          ? [
              {
                arrayStride: VEC2_BYTES,
                attributes: [{ shaderLocation: 4, offset: 0, format: 'float32x2' as const }],
              },
            ]
          : []),
        ...(variant.farEnd
          ? [
              {
                arrayStride: F32_BYTES,
                attributes: [{ shaderLocation: 5, offset: 0, format: 'float32' as const }],
              },
            ]
          : []),
      ],
    },
    fragment: {
      module: createShaderModuleWithDevLog(device, fragmentCode, label),
      entryPoint: 'fs',
      ...(constants && { constants }),
      targets: [
        { format: options.colorFormat, ...(variant.blended && { blend: PREMULTIPLIED_OVER }) },
      ],
    },
    primitive: { topology: 'triangle-list', frontFace: 'ccw', cullMode },
    depthStencil: {
      format: options.depthFormat,
      depthWriteEnabled: !variant.blended,
      depthCompare: resolveDepthCompare('nearer', options.reversedZ),
    },
    multisample: { count: options.sampleCount },
  });
  const pipelineFor = (...args: Parameters<typeof descriptorFor>): GPURenderPipeline =>
    device.createRenderPipeline(descriptorFor(...args));
  const upload = (label: string, data: Float32Array | Uint32Array, usage: number): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const meshOf = (label: string, part: EyeMeshPart): EyeGpuMesh => ({
    buffers: [
      upload(`${label}-positions`, part.positions, GPUBufferUsage.VERTEX),
      upload(`${label}-normals`, part.normals, GPUBufferUsage.VERTEX),
      upload(`${label}-indices`, part.indices, GPUBufferUsage.INDEX),
    ],
    indexCount: part.indices.length,
  });
  const textureSlot = (
    name: string,
    standIn: GPUTexture,
    load: (signal: AbortSignal) => Promise<GPUTexture>,
  ): EyeTextureSlot => createEyeTextureSlot(name, standIn, load, requestRender);
  // Every distance at its range's end and a zero mean: no capillary anywhere.
  const foveaStandIn = device.createTexture({
    label: 'eye-fovea-detail-stand-in',
    size: [1, 1],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture(
    { texture: foveaStandIn },
    new Uint8Array([255, 255, 0, 0]),
    {},
    [1, 1],
  );
  const foveaDetail = textureSlot('eye-fovea-detail', foveaStandIn, (signal) =>
    loadEyeDataMap(device, EYE_FOVEA_DETAIL_FILE, 'eye-fovea-detail', signal),
  );
  const subLayers = EYE_SUB_LAYERS.map((row) => ({
    id: row.id,
    draw: SUB_LAYER_FACTORIES[row.id]({
      device,
      geometry,
      retinaMaterial,
      retinaOct,
      foveaDetail,
      nerveSheathChart,
      pipeline: pipelineFor,
      uploadMesh: meshOf,
      textureSlot,
    }),
  }));
  // Every mesh is one open or closed shell, so with a cut its back faces are the inside; across the
  // limbus that inside is the clear cornea, blended (tissue id 1 is the cornea).
  const [scatterR, scatterG, scatterB] = EYE_TISSUES[1].albedo;
  const nerveEnd = nerveEndConstants(geometry.opticNerve);
  const innerWallFor = (clear: boolean): GPURenderPipeline =>
    pipelineFor(
      clear ? 'eye-inner-wall-clear' : 'eye-inner-wall',
      innerWallFragmentCode,
      {
        ...nerveEnd,
        CLEAR_PASS: clear ? 1 : 0,
        CORNEA_SCATTER_R: scatterR,
        CORNEA_SCATTER_G: scatterG,
        CORNEA_SCATTER_B: scatterB,
      },
      'front',
      undefined,
      { blended: clear },
    );
  const innerWallPipeline = innerWallFor(false);
  const innerWallClearPipeline = innerWallFor(true);
  const cutFace = createCutFaceDraw(device, options, bindGroupLayout, maps.tissue, {
    ...refractionConstants(retinaMaterial, geometry.surfaces),
    ...lensEllipsoidConstants(geometry.surfaces),
  });

  // Colour maps are sRGB-decoded by the format (alpha stays linear), so mips average in linear
  // light; the retina relief is all data. Mips, because at 300 mm the iris map's 4096 columns
  // shrink to a few hundred pixels round the ring.
  const mapTexture = (
    label: string,
    bitmap: ImageBitmap,
    format: GPUTextureFormat = 'rgba8unorm-srgb',
  ): GPUTexture => {
    const texture = device.createTexture({
      label,
      size: [bitmap.width, bitmap.height],
      format,
      mipLevelCount: mipLevelCount(bitmap.width, bitmap.height),
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    device.queue.copyExternalImageToTexture({ source: bitmap }, { texture }, [
      bitmap.width,
      bitmap.height,
    ]);
    generateMipChain(device, texture);
    return texture;
  };
  const irisTexture = mapTexture('eye-iris-map', maps.iris);
  const scleraTexture = mapTexture('eye-sclera-map', maps.sclera);
  const nerveSheathTexture = mapTexture('eye-nerve-sheath-map', maps.nerveSheath);
  const retinaMaterialTexture = mapTexture('eye-retina-material-map', maps.retinaMaterial);
  const retinaReliefTexture = mapTexture('eye-retina-relief-map', maps.retinaRelief, 'rgba8unorm');

  // Only the cut's ghost edge reads it; the slices are stacked down the one 2D texture, as the
  // density Layer's march reads them.
  const blueNoiseTexture = device.createTexture({
    label: 'eye-blue-noise-mask',
    size: [BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES],
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture(
    { texture: blueNoiseTexture },
    blueNoiseMask,
    { bytesPerRow: BLUE_NOISE_MASK_SIZE },
    [BLUE_NOISE_MASK_SIZE, BLUE_NOISE_MASK_SIZE * BLUE_NOISE_MASK_SLICES],
  );

  const uniforms = new Float32Array(EYE_UNIFORMS_BYTES / Float32Array.BYTES_PER_ELEMENT);
  const { irisMargin, lensFront } = geometry;
  // The roll's waist follows the pupil, so of the fitted torus only its height and tube stay.
  uniforms.set([irisMargin.centreZMm, irisMargin.tubeRadiusMm], IRIS_MARGIN_OFFSET_FLOATS);
  uniforms.set([lensFront.centreZMm, lensFront.radiusMm], LENS_FRONT_OFFSET_FLOATS);
  uniforms[END_FADE_OFFSET_FLOATS] = EYE_END_FADE_MM;
  const uniformBuffer = device.createBuffer({
    label: 'eye-uniforms',
    size: EYE_UNIFORMS_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  // Zero (no window) as created; rewritten only while a window is asked for, and once after.
  const tissueWindowFloats = new Float32Array(TISSUE_WINDOW_BYTES / Float32Array.BYTES_PER_ELEMENT);
  const tissueWindowBuffer = device.createBuffer({
    label: 'eye-tissue-window',
    size: TISSUE_WINDOW_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  let tissueWindowShown = false;
  // Bound while the windows light the eye; never read then (the shader's branch is uniform).
  const placeholderCube = uploadEnvironmentCube(device, 'eye-environment-placeholder', null);
  const envSampler = device.createSampler({
    label: 'eye-environment-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const bindGroupOf = (envCube: GPUTexture): GPUBindGroup =>
    device.createBindGroup({
      label: 'eye-bind-group',
      layout: bindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: uniformBuffer } },
        { binding: 1, resource: irisTexture.createView() },
        {
          binding: 2,
          resource: device.createSampler({
            label: 'eye-iris-sampler',
            // Columns are the angle round the iris, so they wrap; rows are radius and clamp.
            addressModeU: 'repeat',
            addressModeV: 'clamp-to-edge',
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
            maxAnisotropy: 8,
          }),
        },
        { binding: 3, resource: scleraTexture.createView() },
        {
          binding: 4,
          resource: device.createSampler({
            label: 'eye-sclera-sampler',
            // The sclera's and the retina's discs never reach the map's edge; both are seen at
            // grazing angles all round.
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
            maxAnisotropy: 8,
          }),
        },
        { binding: 5, resource: envCube.createView({ dimension: 'cube' }) },
        { binding: 6, resource: envSampler },
        { binding: 7, resource: retinaMaterialTexture.createView() },
        { binding: 8, resource: retinaReliefTexture.createView() },
        { binding: 9, resource: blueNoiseTexture.createView() },
        { binding: 10, resource: nerveSheathTexture.createView() },
        { binding: TISSUE_WINDOW_BINDING, resource: { buffer: tissueWindowBuffer } },
      ],
    });
  let bindGroup = bindGroupOf(placeholderCube);
  let environment: EyeEnvironment | null = null;
  let environmentTexture: GPUTexture | null = null;

  const exposureOf = (env: EyeEnvironment): number => env.exposureScale * ENVIRONMENT_MEAN_RADIANCE;

  return {
    setLight(next: EyeEnvironment | null, rotationRad: number): void {
      if (next !== environment) {
        environmentTexture?.destroy();
        environmentTexture =
          next === null ? null : uploadEnvironmentCube(device, 'eye-environment', next);
        bindGroup = bindGroupOf(environmentTexture ?? placeholderCube);
        environment = next;
        if (next !== null) {
          uniforms.set(
            environmentIrradianceTerms(next.shRadiance, exposureOf(next)),
            ENV_IRRADIANCE_OFFSET_FLOATS,
          );
        }
      }
      uniforms.set(
        [
          Math.cos(rotationRad),
          Math.sin(rotationRad),
          next === null ? 0 : exposureOf(next),
          next === null ? 0 : 1,
        ],
        ENV_LIGHT_OFFSET_FLOATS,
      );
    },
    draw(pass: GPURenderPassEncoder, view: EyeView, asked: EyeDrawFlags = DEFAULT_FLAGS): void {
      const flags = retinaLayersDrawn(asked.subLayers.retinaLayers, view.cameraPosMm)
        ? { ...asked, subLayers: { ...asked.subLayers, retinaLayers: true } }
        : asked;
      uniforms.set(view.viewProj, VIEW_PROJ_OFFSET_FLOATS);
      uniforms.set(view.cameraPosMm, CAMERA_POS_OFFSET_FLOATS);
      const remap = pupilRemap(view.pupilRadiusMm, geometry.irisRootRadiusMm);
      const tables = irisRemapTables(geometry.irisProfileZ, remap);
      uniforms.set(
        [
          remap.pupilRadiusMm,
          remap.rootRadiusMm,
          tables.entriesPerMm,
          flags.irisReliefShadows === false ? 0 : 1,
        ],
        PUPIL_OFFSET_FLOATS,
      );
      for (let entry = 0; entry + 1 < tables.profileZ.length; entry++) {
        uniforms.set(
          [
            tables.profileZ[entry]!,
            tables.profileZ[entry + 1]!,
            tables.restRadiusMm[entry]!,
            tables.restRadiusMm[entry + 1]!,
          ],
          IRIS_SEGMENTS_OFFSET_FLOATS + entry * FLOATS_PER_SEGMENT,
        );
      }
      const clipPlane = flags.clipPlane ?? NO_CUT;
      uniforms.set(clipPlane, CLIP_PLANE_OFFSET_FLOATS);
      const { bevelMm, ghostMm } = EYE_CUT_EDGES[flags.cutEdge ?? 'rounded'];
      const refracting = flags.refraction === false ? 0 : 1;
      const musclesDrawn = flags.subLayers.muscles ? 1 : 0;
      uniforms.set([bevelMm, ghostMm, refracting, musclesDrawn], CUT_EDGE_OFFSET_FLOATS);
      device.queue.writeBuffer(uniformBuffer, 0, uniforms);
      const tissueWindow = flags.tissueWindow ?? null;
      if (tissueWindow !== null || tissueWindowShown) {
        writeTissueWindow(tissueWindowFloats, tissueWindow, view.cameraPosMm);
        device.queue.writeBuffer(tissueWindowBuffer, 0, tissueWindowFloats);
        tissueWindowShown = tissueWindow !== null;
      }
      pass.setBindGroup(0, bindGroup);
      const drawn = subLayers.filter(({ id }) => flags.subLayers[id]);
      for (const { draw } of drawn) if (!draw.blended) draw.draw(pass, flags);
      const cut = isCut(clipPlane);
      const walls = cut
        ? drawn.filter(({ draw }) => !draw.twoSided).flatMap(({ draw }) => draw.meshes)
        : [];
      for (const mesh of walls) drawEyeMesh(pass, innerWallPipeline, mesh);
      if (cut) cutFace.drawOpaque(pass, flags.subLayers);
      // The cornea's inside is the farthest clear surface on any ray through the cut: first.
      for (const mesh of walls) drawEyeMesh(pass, innerWallClearPipeline, mesh);
      for (const { draw } of drawn) if (draw.blended) draw.draw(pass, flags);
      if (cut) cutFace.drawClear(pass);
      for (const { draw } of drawn) draw.drawNear?.(pass);
    },
    loading: () => foveaDetail.loading() || subLayers.some(({ draw }) => draw.loading?.() ?? false),
    destroy(): void {
      for (const { draw } of subLayers) draw.destroy();
      foveaDetail.destroy();
      cutFace.destroy();
      uniformBuffer.destroy();
      tissueWindowBuffer.destroy();
      irisTexture.destroy();
      scleraTexture.destroy();
      nerveSheathTexture.destroy();
      retinaMaterialTexture.destroy();
      retinaReliefTexture.destroy();
      blueNoiseTexture.destroy();
      placeholderCube.destroy();
      environmentTexture?.destroy();
    },
  };
}
