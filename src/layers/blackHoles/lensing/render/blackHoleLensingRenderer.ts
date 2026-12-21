/**
 * blackHoleLensingRenderer — the black-hole lens pass: one fullscreen-triangle
 * draw per view classifying capture/escape/annulus rays against the
 * deflection LUT and the sky cubemap. Structural precedent: `bodyGlintRenderer.ts`.
 *
 * LANDMINE — the LUT's captured samples are IEEE `Infinity`, which a
 * fast-math compiler need not preserve, so they upload as
 * `CAPTURE_SENTINEL_RAD` and the fragment threshold-tests instead.
 *
 * LANDMINE — the LUT is an N×1 `texture_2d`: `textureSampleLevel` has no 1D
 * overload and WebKit rejects the `texture_1d` Chrome accepts.
 */

import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { BlackHoleLensingRenderer } from '../@types/BlackHoleLensingRenderer';
import type { SchwarzschildDeflectionLut } from '../@types/SchwarzschildDeflectionLut';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import { BLACK_HOLE_LENSING_LAYOUT, blackHoleLensingPipeline } from './blackHoleLensingPipelines';
import { buildSchwarzschildDeflectionLut } from '../utils/buildSchwarzschildDeflectionLut';
import { BLACK_HOLE_LENSING_UNIFORM_FLOATS } from './packBlackHoleLensingUniforms';

// Dense enough for the fragment's 2-tap lerp to look smooth near the critical
// impact parameter; quadrature is cheap CPU-side, so no reason to skimp.
const LUT_SAMPLE_COUNT = 512;

// 1000 rad: finite, and far beyond any bend angle the LUT can produce.
const CAPTURE_SENTINEL_RAD = 1000;

function createLutTexture(device: GPUDevice, lut: SchwarzschildDeflectionLut): GPUTexture {
  const texture = device.createTexture({
    label: 'black-hole-lensing-lut-texture',
    format: 'r32float',
    dimension: '2d',
    size: { width: lut.samples.length, height: 1 },
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  // Infinity -> CAPTURE_SENTINEL_RAD, everything else passes through
  // unchanged — see the module header.
  const uploadable = new Float32Array(lut.samples.length);
  for (let i = 0; i < lut.samples.length; i++) {
    const sample = lut.samples[i]!;
    uploadable[i] = Number.isFinite(sample) ? sample : CAPTURE_SENTINEL_RAD;
  }
  // No 256-byte bytesPerRow alignment requirement here — that constraint is
  // copyBufferToTexture/copyTextureToBuffer only; queue.writeTexture is exempt.
  device.queue.writeTexture(
    { texture },
    uploadable,
    { bytesPerRow: lut.samples.length * 4 },
    { width: lut.samples.length, height: 1 },
  );
  return texture;
}

export function createBlackHoleLensingRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): BlackHoleLensingRenderer {
  const lut = buildSchwarzschildDeflectionLut(LUT_SAMPLE_COUNT);
  const lutTexture = createLutTexture(device, lut);
  const lutView = lutTexture.createView({ label: 'black-hole-lensing-lut-view' });

  // Sized off the packer's own float count, so a new struct field can't leave
  // this buffer one `writeBuffer` validation error short at runtime.
  const uniformBuffer = device.createBuffer({
    label: 'black-hole-lensing-uniform-buffer',
    size: BLACK_HOLE_LENSING_UNIFORM_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const skySampler = device.createSampler({
    label: 'black-hole-lensing-sky-sampler',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const layout = bindGroupLayout(device, BLACK_HOLE_LENSING_LAYOUT);
  const pipelineSpec = blackHoleLensingPipeline(targetFormat);

  function draw(
    pass: GPURenderPassEncoder,
    uniforms: Float32Array,
    skyCubemapView: GPUTextureView,
  ): void {
    device.queue.writeBuffer(uniformBuffer, 0, uniforms);

    // skyCubemapView changes every frame (see BlackHoleLensingRenderer.d.ts);
    // rebuilding the whole group here keeps this one call site simple.
    const bindGroup = device.createBindGroup({
      label: 'black-hole-lensing-bg',
      layout,
      entries: [
        { binding: 0, resource: { buffer: uniformBuffer } },
        { binding: 1, resource: lutView },
        { binding: 2, resource: skyCubemapView },
        { binding: 3, resource: skySampler },
      ],
    });

    pass.setPipeline(pipeline(device, pipelineSpec));
    pass.setBindGroup(0, bindGroup);
    // Three vertices, one fullscreen triangle — the vertex stage derives
    // each corner's ray from this view's own frustum tangents.
    pass.draw(3);
  }

  function destroy(): void {
    lutTexture.destroy();
    uniformBuffer.destroy();
  }

  const renderer: BlackHoleLensingRenderer = {
    label: 'blackHoleLensingRenderer',
    lut,
    draw,
    pipelineSpecs: [pipelineSpec],
    destroy,
  };
  renderer satisfies LegacyRenderer;
  return renderer;
}
