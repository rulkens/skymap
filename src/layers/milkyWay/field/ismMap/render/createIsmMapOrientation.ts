/**
 * createIsmMapOrientation — the GPU structure-tensor chain over the ISM-map
 * generator's packed map (this module only ever sees `sourceTexture`, never
 * whether the generator that wrote it is running): field blur (separable) ->
 * tensor -> tensor blur (separable) -> coherence, plus the overlay that
 * presents it. Entirely GPU-side, so the zero-initialised source texture
 * makes `dispatchOrientation` safe before the generator has ever run. The perf GATE
 * stays with the caller — it reads the render bag and field tuning, neither
 * of which this module should know about.
 */
import { ISM_MAP_WORKGROUP_SIZE } from '../data/ismMapWorkgroupSize';
import { alignedBytesPerRow } from '../../../../../utils/gpu/alignedBytesPerRow';

import type { BindGroupLayoutSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { computePipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/computePipeline';
import { renderPipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import {
  COHERENCE_LAYOUT,
  COHERENCE_PIPELINE,
  FIELD_BLUR_AZIMUTH_LAYOUT,
  FIELD_BLUR_AZIMUTH_PIPELINE,
  FIELD_BLUR_RING_LAYOUT,
  FIELD_BLUR_RING_PIPELINE,
  ORIENTATION_PRESENT_LAYOUT,
  orientationPresentPipeline,
  TENSOR_BLUR_AZIMUTH_PIPELINE,
  TENSOR_BLUR_RING_PIPELINE,
  TENSOR_LAYOUT,
  TENSOR_PIPELINE,
} from './ismMapOrientationPipelines';
import type { IsmMapOrientation } from '../@types/IsmMapOrientation';
import { ISM_MAP_AZ } from '../data/ismMapAz';
import { ISM_MAP_RINGS } from '../data/ismMapRings';

export async function createIsmMapOrientation(
  device: GPUDevice,
  deps: {
    readonly hdrFormat: GPUTextureFormat;
    /** io.wesl's per-frame camera uniform — the present bind group's binding 0. */
    readonly fieldUbo: GPUBuffer;
    /** The active generator's packed output; this chain's input. */
    readonly sourceTexture: GPUTexture;
  },
): Promise<IsmMapOrientation> {
  const [
    presentPipe,
    fieldBlurAzimuth,
    fieldBlurRing,
    tensor,
    tensorBlurAzimuth,
    tensorBlurRing,
    coherence,
  ] = await Promise.all([
    renderPipeline(device, orientationPresentPipeline(deps.hdrFormat)),
    computePipeline(device, FIELD_BLUR_AZIMUTH_PIPELINE),
    computePipeline(device, FIELD_BLUR_RING_PIPELINE),
    computePipeline(device, TENSOR_PIPELINE),
    computePipeline(device, TENSOR_BLUR_AZIMUTH_PIPELINE),
    computePipeline(device, TENSOR_BLUR_RING_PIPELINE),
    computePipeline(device, COHERENCE_PIPELINE),
  ]);
  // Bilinear sampling is safe here BECAUSE the two channels are the packed
  // (cos2theta, sin2theta) double-angle vector, not a bare angle — only that
  // representation interpolates across the pi wrap without a false
  // zero-crossing (a filament has no head/tail).
  const sampler = device.createSampler({
    label: 'galaxy:orientationSampler',
    addressModeU: 'repeat',
    addressModeV: 'clamp-to-edge',
    magFilter: 'linear',
    minFilter: 'linear',
  });
  // rgba16float, not rg16float: WebGPU core only guarantees WRITE-access
  // storage textures for r32/rgba8/rgba16/rgba32 formats, not 2-component ones,
  // and the coherence pass writes this directly. .zw sit unused; the present
  // shader reads only .xy either way.
  const texture = device.createTexture({
    label: 'galaxy:orientationTex',
    size: [ISM_MAP_AZ, ISM_MAP_RINGS],
    format: 'rgba16float',
    usage:
      GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC,
  });
  // rgba16float = 4 lanes * 2 bytes; only .xy are read back, .zw are copied
  // along for free since a texture copy can't pick channels.
  const readbackBytesPerRow = alignedBytesPerRow(ISM_MAP_AZ * 8);
  const readbackBuffer = device.createBuffer({
    label: 'galaxy:orientationReadbackBuf',
    size: readbackBytesPerRow * ISM_MAP_RINGS,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  // rMin/rMax only. Doubles as the tensor pass's grid uniform (its aspect
  // weight needs the same rMin/rMax the present shader's ray-mapping does) —
  // one buffer bound into two pipelines' bind groups, not two to keep in sync.
  const gridUbo = device.createBuffer({
    label: 'galaxy:orientationGridUbo',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  // sigmaDeriv/sigmaInteg only — the chain wants two, not one: a small
  // derivative scale suppresses noise before the gradient, a larger integration
  // scale (2-3x it, conventionally) averages orientations after the tensor.
  const sigmaUbo = device.createBuffer({
    label: 'galaxy:ismMapOrientationSigmaUbo',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  // gasFloor/gasScaleLength/rMin/rMax/ambient — ismMapOrientationField.wesl's
  // own pedestal-subtraction uniform (its `IsmMapOrientationPedestal`), bound
  // only into the field-blur-AZIMUTH bind group below: that is the one
  // dispatch that reads raw dust off `sourceTexture`, so it is the one that
  // needs to know the pedestal it must subtract before the gradient stage.
  // 5 floats = 20 bytes, rounded up to this module's own 16-byte-block
  // convention (see sigmaUbo/gridUbo above).
  const pedestalUbo = device.createBuffer({
    label: 'galaxy:ismMapOrientationPedestalUbo',
    size: 32,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const presentBindGroup = device.createBindGroup({
    label: 'galaxy:orientationPresentBG',
    layout: bindGroupLayout(device, ORIENTATION_PRESENT_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: deps.fieldUbo } },
      { binding: 1, resource: texture.createView() },
      { binding: 2, resource: sampler },
      { binding: 3, resource: { buffer: gridUbo } },
    ],
  });

  // Every intermediate is ISM_MAP_AZ x ISM_MAP_RINGS, allocated once and given
  // BOTH TEXTURE_BINDING (the next pass reads it) and STORAGE_BINDING (this
  // pass writes it). r32float for the single-channel field stage, rgba16float
  // for the packed-tensor stage — both core-guaranteed write-access formats.
  const makeScratch = (label: string, format: GPUTextureFormat): GPUTexture =>
    device.createTexture({
      label,
      size: [ISM_MAP_AZ, ISM_MAP_RINGS],
      format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
    });
  const fieldBlurTex = makeScratch('galaxy:orientationFieldBlurTex', 'r32float');
  const fieldSmoothTex = makeScratch('galaxy:orientationFieldSmoothTex', 'r32float');
  const tensorRawTex = makeScratch('galaxy:orientationTensorRawTex', 'rgba16float');
  const tensorBlurTex = makeScratch('galaxy:orientationTensorBlurTex', 'rgba16float');
  const tensorFinalTex = makeScratch('galaxy:orientationTensorFinalTex', 'rgba16float');

  // One bind group per stage, built once: every resource here lives as long
  // as this module. `extra` is the field-blur-azimuth layout's own binding 3
  // (pedestalUbo); no other stage's layout has it, so omit it for those.
  const makeStageBindGroup = (
    label: string,
    layoutSpec: BindGroupLayoutSpec,
    src: GPUTexture,
    dst: GPUTexture,
    uniform: GPUBuffer,
    extra?: GPUBuffer,
  ): GPUBindGroup =>
    device.createBindGroup({
      label,
      layout: bindGroupLayout(device, layoutSpec),
      entries: [
        { binding: 0, resource: src.createView() },
        { binding: 1, resource: dst.createView() },
        { binding: 2, resource: { buffer: uniform } },
        ...(extra ? [{ binding: 3, resource: { buffer: extra } }] : []),
      ],
    });

  // Ordered exactly as they dispatch; each stage reads the previous stage's write.
  const stages: readonly { pipeline: GPUComputePipeline; bindGroup: GPUBindGroup }[] = [
    {
      pipeline: fieldBlurAzimuth,
      bindGroup: makeStageBindGroup(
        'galaxy:ismMapOrientationFieldBlurAzimuthBG',
        FIELD_BLUR_AZIMUTH_LAYOUT,
        deps.sourceTexture,
        fieldBlurTex,
        sigmaUbo,
        pedestalUbo,
      ),
    },
    {
      pipeline: fieldBlurRing,
      bindGroup: makeStageBindGroup(
        'galaxy:ismMapOrientationFieldBlurRingBG',
        FIELD_BLUR_RING_LAYOUT,
        fieldBlurTex,
        fieldSmoothTex,
        sigmaUbo,
      ),
    },
    {
      // The tensor stage takes the GRID uniform, not the sigma one.
      pipeline: tensor,
      bindGroup: makeStageBindGroup(
        'galaxy:ismMapOrientationTensorBG',
        TENSOR_LAYOUT,
        fieldSmoothTex,
        tensorRawTex,
        gridUbo,
      ),
    },
    {
      pipeline: tensorBlurAzimuth,
      bindGroup: makeStageBindGroup(
        'galaxy:ismMapOrientationTensorBlurAzimuthBG',
        TENSOR_LAYOUT,
        tensorRawTex,
        tensorBlurTex,
        sigmaUbo,
      ),
    },
    {
      pipeline: tensorBlurRing,
      bindGroup: makeStageBindGroup(
        'galaxy:ismMapOrientationTensorBlurRingBG',
        TENSOR_LAYOUT,
        tensorBlurTex,
        tensorFinalTex,
        sigmaUbo,
      ),
    },
    {
      // The coherence stage takes no uniform — src and dst only.
      pipeline: coherence,
      bindGroup: device.createBindGroup({
        label: 'galaxy:ismMapOrientationCoherenceBG',
        layout: bindGroupLayout(device, COHERENCE_LAYOUT),
        entries: [
          { binding: 0, resource: tensorFinalTex.createView() },
          { binding: 1, resource: texture.createView() },
        ],
      }),
    },
  ];

  const dispatchX = ISM_MAP_AZ / ISM_MAP_WORKGROUP_SIZE;
  const dispatchY = ISM_MAP_RINGS / ISM_MAP_WORKGROUP_SIZE;

  return {
    texture,
    readbackBuffer,
    readbackBytesPerRow,
    presentPipeline: presentPipe,
    presentBindGroup,

    dispatchOrientation({
      grid,
      sigmaDerivTexels,
      sigmaIntegTexels,
      gasFloor,
      gasScaleLength,
      ambient,
    }): void {
      device.queue.writeBuffer(gridUbo, 0, new Float32Array([grid.rMin, grid.rMax, 0, 0]));
      device.queue.writeBuffer(
        sigmaUbo,
        0,
        new Float32Array([sigmaDerivTexels, sigmaIntegTexels, 0, 0]),
      );
      device.queue.writeBuffer(
        pedestalUbo,
        0,
        new Float32Array([gasFloor, gasScaleLength, grid.rMin, grid.rMax, ambient, 0, 0, 0]),
      );
      const enc = device.createCommandEncoder({ label: 'galaxy:ismMapOrientation' });
      // All six dispatches share ONE compute pass: WebGPU orders
      // dispatchWorkgroups calls within a single pass, so no extra pass boundary
      // is needed between stages just because the texture object changed.
      const pass = enc.beginComputePass({ label: 'galaxy:ismMapOrientationPass' });
      for (const stage of stages) {
        pass.setPipeline(stage.pipeline);
        pass.setBindGroup(0, stage.bindGroup);
        pass.dispatchWorkgroups(dispatchX, dispatchY);
      }
      pass.end();
      device.queue.submit([enc.finish()]);
    },

    dispose(): void {
      texture.destroy();
      readbackBuffer.destroy();
      gridUbo.destroy();
      sigmaUbo.destroy();
      pedestalUbo.destroy();
      fieldBlurTex.destroy();
      fieldSmoothTex.destroy();
      tensorRawTex.destroy();
      tensorBlurTex.destroy();
      tensorFinalTex.destroy();
    },
  };
}
