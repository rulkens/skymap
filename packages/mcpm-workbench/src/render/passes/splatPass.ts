/**
 * createSplatPass — Polyphorm's particle view: a compute dispatch splats every FREE AGENT
 * into an atomic u32 screen buffer (mcpm/splatTransform.wesl), then a fullscreen fragment
 * tonemaps that buffer into the HDR accum target (mcpm/splatBlit.wesl). The catalog prefix
 * of the lanes is skipped here — those rows are the Galaxies layer's to draw.
 * Bind groups follow io.wesl's contract so the kernel reads the agent lanes unchanged —
 * group(0) a `McpmUniforms`-shaped buffer for the counts, group(1) slots 3..5, and
 * group(2) this pass's own camera, accumulation buffer, and footprint uniform.
 * Layouts are explicit, never 'auto'. It owns its group(0) buffer, like tracePass:
 * it reads only counts, and the sim's is COMPUTE-only.
 */
import type { AgentBuffers } from '../../../@types/sim/AgentBuffers';
import type { GridBox } from '../../../@types/grid/GridBox';
import { UNIFORM_BYTES } from '../../sim/uniformBytes.constant';
import { writeMcpmCamera } from '../camera/writeMcpmCamera';
import { bindGroupLayout } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayout';
import { computePipeline } from '../../../../shared/src/services/gpu/pipelines/computePipeline';
import { renderPipeline } from '../../../../shared/src/services/gpu/pipelines/renderPipeline';
import {
  SPLAT_AGENT_LAYOUT,
  SPLAT_BLIT_LAYOUT,
  SPLAT_SIM_LAYOUT,
  SPLAT_TRANSFORM_LAYOUT,
  SPLAT_TRANSFORM_PIPELINE,
  splatBlitPipeline,
} from './splatPipelines';
import { MCPM_CAMERA_BYTES } from '../camera/mcpmCameraBytes.constant';
import type { McpmCameraView } from '../../../@types/render/camera/McpmCameraView';

/**
 * `sampleWeight` is the raymarch's own knob: the fork feeds both views the same one.
 * `intensity`/`pointSizePx` are this layer's own (ControlsPanel's Agents section) — routed
 * to the blit uniform and the transform-stage footprint uniform respectively, the same split
 * galaxyOverlayPass makes between vertex-stage size and its own brightness knob.
 */
export type SplatView = McpmCameraView & {
  readonly sampleWeight: number;
  readonly intensity: number;
  readonly pointSizePx: number;
};

export type SplatPass = {
  /** Follow the drawable size; the accumulation buffer is one u32 per pixel. */
  resize(width: number, height: number): void;
  /** Splat then blit into `target`. LOADS and adds: the graph clears the frame, not this. */
  draw(encoder: GPUCommandEncoder, target: GPUTextureView, view: SplatView): void;
  dispose(): void;
};

// The counts are members 12..13 of io.wesl's McpmUniforms (UNIFORM_BYTES sizes it).
const N_DATA_POINTS_INDEX = 12;
// splatTransform.wesl's SPLAT_WG_SIZE — mirrored, so the dispatch covers every particle.
const SPLAT_WG_SIZE = 256;
// SplatBlit is 12 bytes of payload (screenWidth, sampleWeight, intensity); uniform
// buffers bind at a 16-byte minimum.
const BLIT_UNIFORM_BYTES = 16;
// SplatFootprint is 4 bytes of payload (pointSizePx); same 16-byte minimum.
const FOOTPRINT_UNIFORM_BYTES = 16;

export async function createSplatPass(opts: {
  readonly device: GPUDevice;
  readonly targetFormat: GPUTextureFormat;
  readonly blend: GPUBlendState;
  readonly agents: AgentBuffers;
  readonly box: GridBox;
}): Promise<SplatPass> {
  const { device, agents } = opts;

  const simLayout = bindGroupLayout(device, SPLAT_SIM_LAYOUT);
  const agentLayout = bindGroupLayout(device, SPLAT_AGENT_LAYOUT);
  const transformLayout = bindGroupLayout(device, SPLAT_TRANSFORM_LAYOUT);
  const blitLayout = bindGroupLayout(device, SPLAT_BLIT_LAYOUT);

  // LAYER_BLEND arrives as an argument, like targetFormat.
  const [transformPipeline, blitPipeline] = await Promise.all([
    computePipeline(device, SPLAT_TRANSFORM_PIPELINE),
    renderPipeline(device, splatBlitPipeline(opts.targetFormat, opts.blend)),
  ]);

  const simBuffer = device.createBuffer({
    label: 'mcpm-splat-sim',
    size: UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const counts = new Int32Array(UNIFORM_BYTES / 4);
  counts[N_DATA_POINTS_INDEX] = agents.nDataPoints;
  counts[N_DATA_POINTS_INDEX + 1] = agents.count - agents.nDataPoints;
  device.queue.writeBuffer(simBuffer, 0, counts);

  const camBuffer = device.createBuffer({
    label: 'mcpm-splat-camera',
    size: MCPM_CAMERA_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const camF32 = new Float32Array(MCPM_CAMERA_BYTES / 4);

  const blitUniform = device.createBuffer({
    label: 'mcpm-splat-blit-uniform',
    size: BLIT_UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const blitBytes = new ArrayBuffer(BLIT_UNIFORM_BYTES);
  const blitU32 = new Uint32Array(blitBytes);
  const blitF32 = new Float32Array(blitBytes);

  const footprintUniform = device.createBuffer({
    label: 'mcpm-splat-footprint-uniform',
    size: FOOTPRINT_UNIFORM_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const footprintF32 = new Float32Array(FOOTPRINT_UNIFORM_BYTES / 4);

  const simBindGroup = device.createBindGroup({
    label: 'mcpm-splat-sim',
    layout: simLayout,
    entries: [{ binding: 0, resource: { buffer: simBuffer } }],
  });
  const agentBindGroup = device.createBindGroup({
    label: 'mcpm-splat-agents',
    layout: agentLayout,
    entries: [
      { binding: 3, resource: { buffer: agents.x } },
      { binding: 4, resource: { buffer: agents.y } },
      { binding: 5, resource: { buffer: agents.z } },
    ],
  });

  let curWidth = 0;
  let curHeight = 0;
  let accumBuffer: GPUBuffer | null = null;
  let transformBindGroup: GPUBindGroup | null = null;
  let blitBindGroup: GPUBindGroup | null = null;

  function resize(width: number, height: number): void {
    if (width === curWidth && height === curHeight && accumBuffer) return;
    curWidth = width;
    curHeight = height;

    accumBuffer?.destroy();
    accumBuffer = device.createBuffer({
      label: 'mcpm-splat-accum',
      size: width * height * 4,
      // COPY_DST for the per-frame clearBuffer: a stale frame's counts would accumulate.
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    transformBindGroup = device.createBindGroup({
      label: 'mcpm-splat-transform',
      layout: transformLayout,
      entries: [
        { binding: 0, resource: { buffer: camBuffer } },
        { binding: 1, resource: { buffer: accumBuffer } },
        { binding: 2, resource: { buffer: footprintUniform } },
      ],
    });
    blitBindGroup = device.createBindGroup({
      label: 'mcpm-splat-blit',
      layout: blitLayout,
      entries: [
        { binding: 0, resource: { buffer: blitUniform } },
        { binding: 1, resource: { buffer: accumBuffer } },
      ],
    });
  }

  return {
    resize,
    draw(encoder: GPUCommandEncoder, target: GPUTextureView, view: SplatView): void {
      if (!accumBuffer || !transformBindGroup || !blitBindGroup) {
        throw new Error('SplatPass.draw: call resize() before splatting');
      }
      writeMcpmCamera(camF32, opts.box, view);
      device.queue.writeBuffer(camBuffer, 0, camF32);
      blitU32[0] = curWidth;
      blitF32[1] = view.sampleWeight;
      blitF32[2] = view.intensity;
      device.queue.writeBuffer(blitUniform, 0, blitBytes);
      footprintF32[0] = view.pointSizePx;
      device.queue.writeBuffer(footprintUniform, 0, footprintF32);

      encoder.clearBuffer(accumBuffer);
      const splat = encoder.beginComputePass({ label: 'mcpm-splat-transform' });
      splat.setPipeline(transformPipeline);
      splat.setBindGroup(0, simBindGroup);
      splat.setBindGroup(1, agentBindGroup);
      splat.setBindGroup(2, transformBindGroup);
      // Free agents only — the kernel adds nDataPoints to its invocation index, so the
      // dispatch must cover the SUFFIX of the lanes, not all of them.
      splat.dispatchWorkgroups(Math.ceil((agents.count - agents.nDataPoints) / SPLAT_WG_SIZE));
      splat.end();

      const blit = encoder.beginRenderPass({
        label: 'mcpm-splat-blit',
        colorAttachments: [{ view: target, loadOp: 'load', storeOp: 'store' }],
      });
      blit.setPipeline(blitPipeline);
      blit.setBindGroup(0, blitBindGroup);
      blit.draw(3);
      blit.end();
    },
    dispose(): void {
      accumBuffer?.destroy();
      accumBuffer = null;
      simBuffer.destroy();
      camBuffer.destroy();
      blitUniform.destroy();
      footprintUniform.destroy();
    },
  };
}
