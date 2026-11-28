/**
 * createBenchPresenter — the bench's stand-in for the app's frame: a multisampled linear HDR
 * scene the eye draws into, resolved, bloomed by the app's own pass sequence and pyramid on
 * targets named and sized as the app's rows, and tone-mapped onto the canvas through its -srgb view.
 * The film look's streak and veil rows are not hosted: with the look on, `encodeBloom` asks for them and throws.
 */

import vertexCode from '../../../../src/services/gpu/shaders/eyeBench/vertex.wesl?static';
import fragmentCode from '../../../../src/services/gpu/shaders/eyeBench/fragment.wesl?static';
import { createBloomPyramid } from '../../../../src/services/gpu/passes/bloomPyramid';
import { encodeBloom } from '../../../../src/services/gpu/passes/encodeBloom';
import { BLOOM_LEVELS, bloomScale } from '../../../../src/data/bloomConstants';
import { DEFAULT_FILM } from '../../../../src/data/film/filmDefaults';
import { reducedTargetSize } from '../../../../src/utils/gpu/reducedTargetSize';
import { createShaderModuleWithDevLog } from '../../../shared/src/services/gpu/shaderCompileLogger';
import type { BenchPresenter } from '../../@types/render/BenchPresenter';
import type { SceneTargets } from '../../@types/render/SceneTargets';
import {
  BENCH_BACKGROUND,
  BENCH_DEPTH_FORMAT,
  BENCH_SAMPLE_COUNT,
  BENCH_SCENE_FORMAT,
} from '../data/eyeBench.constants';

export function createBenchPresenter(device: GPUDevice, context: GPUCanvasContext): BenchPresenter {
  const canvasFormat = navigator.gpu.getPreferredCanvasFormat();
  const srgbFormat = `${canvasFormat}-srgb` as GPUTextureFormat;
  context.configure({
    device,
    format: canvasFormat,
    viewFormats: [srgbFormat],
    alphaMode: 'opaque',
  });
  const pipeline = device.createRenderPipeline({
    label: 'eye-bench-present',
    layout: 'auto',
    vertex: {
      module: createShaderModuleWithDevLog(device, vertexCode, 'eye-bench-present-vs'),
      entryPoint: 'vs',
    },
    fragment: {
      module: createShaderModuleWithDevLog(device, fragmentCode, 'eye-bench-present-fs'),
      entryPoint: 'fs',
      targets: [{ format: srgbFormat }],
    },
    primitive: { topology: 'triangle-list' },
  });

  // One f32 gain (2^EV) for the present shader; padded to the 16-byte uniform minimum.
  const exposureBuffer = device.createBuffer({
    label: 'eye-bench-exposure',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const exposureData = new Float32Array(4);
  const pyramid = createBloomPyramid(device, BENCH_SCENE_FORMAT);
  const transparentBlack: GPUColorDict = { r: 0, g: 0, b: 0, a: 0 };

  let targets: SceneTargets | null = null;
  const allocate = (width: number, height: number): SceneTargets => {
    const make = (
      label: string,
      format: GPUTextureFormat,
      sampleCount: number,
      usage: number,
      size: [number, number] = [width, height],
    ) => device.createTexture({ label, size, format, sampleCount, usage });
    const color = make(
      'eye-bench-scene-msaa',
      BENCH_SCENE_FORMAT,
      BENCH_SAMPLE_COUNT,
      GPUTextureUsage.RENDER_ATTACHMENT,
    );
    const resolve = make(
      'eye-bench-scene',
      BENCH_SCENE_FORMAT,
      1,
      GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    );
    const depth = make(
      'eye-bench-depth',
      BENCH_DEPTH_FORMAT,
      BENCH_SAMPLE_COUNT,
      GPUTextureUsage.RENDER_ATTACHMENT,
    );
    const bloomLevels = Array.from({ length: BLOOM_LEVELS }, (_unused, level) =>
      make(
        `eye-bench-bloom${level}`,
        BENCH_SCENE_FORMAT,
        1,
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        reducedTargetSize(width, height, bloomScale(level)),
      ),
    );
    const bloomTargets = [
      ['hdr', resolve] as const,
      ...bloomLevels.map((texture, level) => [`bloom${level}`, texture] as const),
    ];
    return {
      width,
      height,
      textures: [color, resolve, depth, ...bloomLevels],
      color: color.createView(),
      resolve: resolve.createView(),
      depth: depth.createView(),
      bloom: new Map(
        bloomTargets.map(([id, texture]) => [id, { texture, view: texture.createView() }]),
      ),
      bindGroup: device.createBindGroup({
        label: 'eye-bench-present',
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: resolve.createView() },
          { binding: 1, resource: { buffer: exposureBuffer } },
        ],
      }),
    };
  };
  const current = (): SceneTargets => {
    if (targets === null) throw new Error('createBenchPresenter: resize before drawing');
    return targets;
  };

  return {
    resize(width, height) {
      if (targets?.width === width && targets.height === height) return;
      for (const texture of targets?.textures ?? []) texture.destroy();
      targets = allocate(width, height);
    },
    beginScene(encoder, timestampWrites) {
      const scene = current();
      return encoder.beginRenderPass({
        label: 'eye-bench-scene',
        colorAttachments: [
          {
            view: scene.color,
            resolveTarget: scene.resolve,
            clearValue: BENCH_BACKGROUND,
            loadOp: 'clear',
            storeOp: 'discard',
          },
        ],
        depthStencilAttachment: {
          view: scene.depth,
          depthClearValue: 1,
          depthLoadOp: 'clear',
          depthStoreOp: 'discard',
        },
        ...(timestampWrites === undefined ? {} : { timestampWrites }),
      });
    },
    overlayFormat: srgbFormat,
    bloom(encoder, { threshold, strength }, timestampWrites) {
      const scene = current();
      const target = (id: string) => {
        const found = scene.bloom.get(id);
        if (found === undefined) throw new Error(`eye bench: no bloom target '${id}'`);
        return found;
      };
      encodeBloom(encoder, {
        pyramid,
        viewOf: (id) => target(id).view,
        clearOf: () => transparentBlack,
        texelOf: (id) => [1 / target(id).texture.width, 1 / target(id).texture.height],
        threshold,
        strength,
        film: DEFAULT_FILM,
        timestamps: timestampWrites,
      });
    },
    present(encoder, exposureEv, drawOverlay, timestampWrites) {
      exposureData[0] = 2 ** exposureEv;
      device.queue.writeBuffer(exposureBuffer, 0, exposureData);
      const pass = encoder.beginRenderPass({
        label: 'eye-bench-present',
        colorAttachments: [
          {
            view: context.getCurrentTexture().createView({ format: srgbFormat }),
            loadOp: 'clear',
            storeOp: 'store',
            clearValue: { r: 0, g: 0, b: 0, a: 1 },
          },
        ],
        ...(timestampWrites === undefined ? {} : { timestampWrites }),
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, current().bindGroup);
      pass.draw(3);
      drawOverlay?.(pass);
      pass.end();
    },
  };
}
