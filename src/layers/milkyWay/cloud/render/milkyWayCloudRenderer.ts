/**
 * milkyWayCloudRenderer — two-pass draw for the generated Milky Way point
 * cloud: an ADDITIVE star pass (into `mw-aggregate` — rationale in
 * `milkyWayAggregateTarget.ts`) and a MULTIPLICATIVE-transmittance dust pass
 * (full-res HDR). Both targets are `rgba16float`, so one `targetFormat`
 * describes both pipelines.
 *
 * Stars and dust compile from two DISJOINT WESL modules (see
 * `milkyWayCloudPipelines.ts`). Each pass owns its own bind group AND its own
 * uniform buffer: `queue.writeBuffer` orders against `queue.submit`, not the passes encoded
 * in between, so two writes to one buffer within a frame would both land
 * before either pass ran and the second would silently win for both.
 *
 * Dust's blend is a pinned per-channel MULTIPLY, in `milkyWayCloudPipelines.ts`.
 */

import { rendererFacet } from '../../../../services/gpu/rendererFacet';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import {
  MILKY_WAY_CLOUD_LAYOUT,
  milkyWayCloudDustPipeline,
  milkyWayCloudStarPipeline,
} from './milkyWayCloudPipelines';
import { MILKY_WAY_MODEL_SCALE } from '../../../../data/milkyWay/milkyWayModelScale';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { MilkyWayCloudRenderer } from '../@types/MilkyWayCloudRenderer';
import type { MilkyWayCloudDrawArgs } from '../@types/MilkyWayCloudDrawArgs';
import { writeCameraPrefix } from '../../../../services/gpu/lib/cameraUniforms';
import { MILKY_WAY_CLOUD_UNIFORM_BUFFER_SIZE } from '../../../../data/milkyWay/milkyWayCloudUniformBufferSize';

type Init = {
  device: GPUDevice;
  /**
   * The colour-target format both pipelines write into — the HDR offscreen
   * (`'rgba16float'`), NOT the swap chain. Passed explicitly (never a
   * `GpuContext.format`, which is always the swap-chain format).
   */
  targetFormat: GPUTextureFormat;
};
// The shared corner quad: two triangles covering [-1, 1]^2, matching the tool's
// 'galaxy:quad' winding/order verbatim. Each pass expands one generated record
// into a camera-facing billboard by pushing these corners along camRight/camUp.
const CORNER_QUAD = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);

export function createMilkyWayCloudRenderer(init: Init): MilkyWayCloudRenderer {
  const { device, targetFormat } = init;
  const starSpec = milkyWayCloudStarPipeline(targetFormat);
  const dustSpec = milkyWayCloudDustPipeline(targetFormat);

  const cornerBuffer = device.createBuffer({
    label: 'milkyWayCloud-corner-quad',
    size: CORNER_QUAD.byteLength,
    usage: GPUBufferUsage.VERTEX,
    mappedAtCreation: true,
  });
  new Float32Array(cornerBuffer.getMappedRange()).set(CORNER_QUAD);
  cornerBuffer.unmap();

  // One uniform buffer per pass — see the module header.
  const makeUniformBuffer = (label: string): GPUBuffer =>
    device.createBuffer({
      label,
      size: MILKY_WAY_CLOUD_UNIFORM_BUFFER_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  const starUniformBuffer = makeUniformBuffer('milkyWayCloud-star-uniforms');
  const dustUniformBuffer = makeUniformBuffer('milkyWayCloud-dust-uniforms');

  const starBindGroup = device.createBindGroup({
    label: 'milkyWayCloud-star-bg',
    layout: bindGroupLayout(device, MILKY_WAY_CLOUD_LAYOUT),
    entries: [{ binding: 0, resource: { buffer: starUniformBuffer } }],
  });
  const dustBindGroup = device.createBindGroup({
    label: 'milkyWayCloud-dust-bg',
    layout: bindGroupLayout(device, MILKY_WAY_CLOUD_LAYOUT),
    entries: [{ binding: 0, resource: { buffer: dustUniformBuffer } }],
  });

  // Reused per frame to avoid churning the GC; each entry point fills it
  // whole before uploading, so no stale bytes leak between frames or passes.
  const uniformScratch = new Float32Array(MILKY_WAY_CLOUD_UNIFORM_BUFFER_SIZE / 4);

  // Pack io.wesl's Uniforms into the scratch and upload it to `target`. Both
  // passes read the identical struct; only the viewport differs (the star pass
  // is sized to the reduced-resolution aggregate target).
  function writeUniforms(target: GPUBuffer, args: MilkyWayCloudDrawArgs): void {
    const { vp, viewportPx, pxPerRad, camPosModel, model, fadeAlpha, tuning } = args;
    const f32 = uniformScratch;

    // Pack io.wesl's Uniforms (byte offsets in the io.wesl header):
    // viewProj 0..15, viewportPx 16..17, pxPerRad 18, pad 19, model 20..35,
    // camPosModel 36..39, reserved 40..43, params0 44..47,
    // params1 48..51 (starPxMin, starPxMax, starSizeScale, lodApparent).
    writeCameraPrefix(f32, vp, viewportPx, pxPerRad);
    // Explicit pad zeroing — this scratch is reused across frames, so the
    // pad can't rely on zero-init the way a fresh Float32Array can.
    f32[19] = 0;
    f32.set(model, 20);
    // camPosModel is a vec4 (padded w) landing on a clean 16-byte slot;
    // 40..43 reserved, written zero (scratch reused across frames).
    f32[36] = camPosModel[0];
    f32[37] = camPosModel[1];
    f32[38] = camPosModel[2];
    f32[39] = 0;
    f32[40] = 0;
    f32[41] = 0;
    f32[42] = 0;
    f32[43] = 0;
    // The look knobs are the caller's live `settings.milkyWay.cloud` values, so a
    // DebugPanel slider drag lands on the very next frame. Only the model
    // scale is fixed — it derives from the generation preset's radius.
    // params0 = (fadeAlpha, exposure, modelScale, glowSoftness).
    f32[44] = fadeAlpha;
    f32[45] = tuning.exposure;
    f32[46] = MILKY_WAY_MODEL_SCALE;
    f32[47] = tuning.softness;
    // params1 = (starPxMin, starPxMax, starSizeScale, lodApparent).
    f32[48] = tuning.starPxMin;
    f32[49] = tuning.starPxMax;
    f32[50] = tuning.starSizeScale;
    f32[51] = tuning.lodApparent;

    device.queue.writeBuffer(target, 0, f32);
  }

  // Additive star billboards into the reduced-resolution `mw-aggregate` target.
  function drawStars(pass: GPURenderPassEncoder, args: MilkyWayCloudDrawArgs): void {
    writeUniforms(starUniformBuffer, args);
    pass.setPipeline(pipeline(device, starSpec));
    pass.setBindGroup(0, starBindGroup);
    pass.setVertexBuffer(0, cornerBuffer);
    pass.setVertexBuffer(1, args.buffers.starBuf);
    pass.draw(6, args.buffers.starCount);
  }

  // Multiplicative-transmittance dust into HDR, over the upsampled starlight
  // and the cosmological accumulation behind it.
  function drawDust(pass: GPURenderPassEncoder, args: MilkyWayCloudDrawArgs): void {
    // Skipped when the generation carved no dust layout (dustBuf null).
    if (args.buffers.dustBuf === null) return;
    writeUniforms(dustUniformBuffer, args);
    pass.setPipeline(pipeline(device, dustSpec));
    pass.setBindGroup(0, dustBindGroup);
    pass.setVertexBuffer(0, cornerBuffer);
    pass.setVertexBuffer(1, args.buffers.dustBuf);
    pass.draw(6, args.buffers.dustCount);
  }

  function destroy(): void {
    starUniformBuffer.destroy();
    dustUniformBuffer.destroy();
    cornerBuffer.destroy();
  }

  const renderer: MilkyWayCloudRenderer = {
    label: 'milkyWayCloudRenderer',
    pipelineSpecs: [starSpec, dustSpec],
    stars: rendererFacet('milkyWayCloudStars', [starSpec]),
    dust: rendererFacet('milkyWayCloudDust', [dustSpec]),
    drawStars,
    drawDust,
    destroy,
  };
  // Confirm the shared label+destroy contract without widening the public type.
  renderer satisfies LegacyRenderer;
  return renderer;
}
