/**
 * createCutFaceDraw — the tissue a cut exposes, as one square in the cut plane coloured from the
 * meridian tissue map (shaders/eye/cutFaceFragment.wesl). Its own bind group 1 holds the map, its
 * sampler and the per-tissue look table; group 0 is the eye's. The map's bytes are ids and signed
 * distances, so the texture is plain unorm with no mips: one level, linear only for the distance.
 * Two pipelines over one fragment (`CLEAR_PASS`): the solid tissues opaque, the clear ones blended;
 * `refraction` is the overrides of the trace the clear ones see through (`refractionConstants`).
 */

import vertexCode from '../../../../services/gpu/shaders/eye/vertexCutFace.wesl?static';
import fragmentCode from '../../../../services/gpu/shaders/eye/cutFaceFragment.wesl?static';
import { createShaderModuleWithDevLog } from '../../../../../packages/shared/src/services/gpu/shaderCompileLogger';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../services/gpu/lib/blendStates';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import type { EyeCutFaceDraw } from '../@types/cutFace/EyeCutFaceDraw';
import type { EyeRendererOptions } from '../@types/EyeRendererOptions';
import { EYE_TISSUES } from '../data/cutFace/eyeTissues.constant';

const FLOATS_PER_TISSUE = 4;
const QUAD_VERTICES = 6;

export function createCutFaceDraw(
  device: GPUDevice,
  options: EyeRendererOptions,
  eyeBindGroupLayout: GPUBindGroupLayout,
  tissueMap: ImageBitmap,
  refraction: Record<string, number>,
): EyeCutFaceDraw {
  const layout = device.createBindGroupLayout({
    label: 'eye-cut-face-bind-group-layout',
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
    ],
  });
  const pipelineLayout = device.createPipelineLayout({
    label: 'eye-cut-face-pipeline-layout',
    bindGroupLayouts: [eyeBindGroupLayout, layout],
  });
  const vertexModule = createShaderModuleWithDevLog(device, vertexCode, 'eye-cut-face-vertex');
  const fragmentModule = createShaderModuleWithDevLog(device, fragmentCode, 'eye-cut-face');
  // The see-through pass is the solid tissues' fragment, blended (tissueWindow.wesl).
  // CANDIDATE `screenDoor`: the solid tissues' opaque pass keeping the window's retina on a share of
  // the samples (`EyeTissueWindow.screenDoor`).
  const pipelineFor = (clear: boolean, seeThrough = false, screenDoor = false): GPURenderPipeline =>
    device.createRenderPipeline({
      label: screenDoor
        ? 'eye-cut-face-screen-door'
        : seeThrough
          ? 'eye-cut-face-see-through'
          : clear
            ? 'eye-cut-face-clear'
            : 'eye-cut-face',
      layout: pipelineLayout,
      vertex: { module: vertexModule, entryPoint: 'vs' },
      fragment: {
        module: fragmentModule,
        entryPoint: screenDoor ? 'fsScreenDoor' : 'fs',
        constants: {
          ...refraction,
          CLEAR_PASS: clear ? 1 : 0,
          ...(seeThrough && { WINDOW_PASS: 1 }),
          ...(screenDoor && { SCREEN_DOOR: 1, SAMPLE_COUNT: options.sampleCount }),
        },
        targets: [
          {
            format: options.colorFormat,
            ...((clear || seeThrough) && { blend: PREMULTIPLIED_OVER_BLEND }),
          },
        ],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: options.depthFormat,
        depthWriteEnabled: !clear && !seeThrough,
        depthCompare: resolveDepthCompare('nearer', options.reversedZ),
      },
      multisample: { count: options.sampleCount },
    });
  const opaquePipeline = pipelineFor(false);
  const clearPipeline = pipelineFor(true);
  let seeThroughPipeline: GPURenderPipeline | null = null;
  let screenDoorPipeline: GPURenderPipeline | null = null;
  const texture = device.createTexture({
    label: 'eye-tissue-map',
    size: [tissueMap.width, tissueMap.height],
    format: 'rgba8unorm',
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture({ source: tissueMap }, { texture }, [
    tissueMap.width,
    tissueMap.height,
  ]);
  const looks = new Float32Array(EYE_TISSUES.length * FLOATS_PER_TISSUE);
  const looksBuffer = device.createBuffer({
    label: 'eye-cut-face-tissues',
    size: looks.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const bindGroup = device.createBindGroup({
    label: 'eye-cut-face-bind-group',
    layout,
    entries: [
      { binding: 0, resource: texture.createView() },
      {
        binding: 1,
        resource: device.createSampler({
          label: 'eye-tissue-sampler',
          magFilter: 'linear',
          minFilter: 'linear',
        }),
      },
      { binding: 2, resource: { buffer: looksBuffer } },
    ],
  });

  return {
    drawOpaque(pass, subLayers, screenDoor = false) {
      EYE_TISSUES.forEach(({ albedo, subLayer }, id) => {
        const shown = albedo !== null && subLayer !== null && subLayers[subLayer];
        looks.set([...(albedo ?? [0, 0, 0]), shown ? 1 : 0], id * FLOATS_PER_TISSUE);
      });
      device.queue.writeBuffer(looksBuffer, 0, looks);
      pass.setPipeline(
        screenDoor ? (screenDoorPipeline ??= pipelineFor(false, false, true)) : opaquePipeline,
      );
      pass.setBindGroup(1, bindGroup);
      pass.draw(QUAD_VERTICES);
    },
    drawClear(pass) {
      pass.setPipeline(clearPipeline);
      pass.setBindGroup(1, bindGroup);
      pass.draw(QUAD_VERTICES);
    },
    drawSeeThrough(pass) {
      pass.setPipeline((seeThroughPipeline ??= pipelineFor(false, true)));
      pass.setBindGroup(1, bindGroup);
      pass.draw(QUAD_VERTICES);
    },
    destroy() {
      texture.destroy();
      looksBuffer.destroy();
    },
  };
}
