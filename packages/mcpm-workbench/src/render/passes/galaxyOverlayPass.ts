/**
 * createGalaxyOverlayPass — the catalog points as additive dots, the Galaxies layer
 * (mcpm/galaxyPoints.wesl): six vertices per instance, positions vertex-pulled from
 * `agents`. The harness hands this pass its OWN `overlayAgents` lanes — every loaded
 * point, in-box or not — not the box-culled set the sim/splat share, so every lane is drawn.
 * The lanes are bound read-only here, NOT through io.wesl's group(1) contract: a vertex
 * stage cannot bind read_write storage, so this pass declares its own. What keeps the dots
 * on the trace they annotate is the shared McpmCamera, not a shared binding.
 */
import type { AgentBuffers } from '../../../@types/sim/AgentBuffers';
import type { GridBox } from '../../../@types/grid/GridBox';
import { writeMcpmCamera } from '../camera/writeMcpmCamera';
import pointsWgsl from '../../../../../src/services/gpu/shaders/mcpm/galaxyPoints.wesl?static';
import { MCPM_CAMERA_BYTES } from '../camera/mcpmCameraBytes.constant';
import type { McpmCameraView } from '../../../@types/render/camera/McpmCameraView';
import { bindGroupLayout } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayout';
import { bindGroupLayoutSpec } from '../../../../shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../shared/src/services/gpu/pipelines/bufferEntry';
import { renderPipeline } from '../../../../shared/src/services/gpu/pipelines/renderPipeline';

/** The layer's two live knobs; `pointSizePx` is galaxyPoints.wesl's screen-space `radiusPx`. */
export type GalaxyOverlayOptions = {
  readonly intensity: number;
  readonly pointSizePx: number;
};

export type GalaxyOverlayPass = {
  /** Draw the points into `target`. LOADS and adds onto whatever layers came before. */
  draw(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    view: McpmCameraView,
    options: GalaxyOverlayOptions,
  ): void;
  dispose(): void;
};

const VERTICES_PER_POINT = 6; // galaxyPoints.wesl's two-triangle quad

const CAMERA_LAYOUT = bindGroupLayoutSpec('mcpm-galaxy-camera-layout', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);
const POINT_LAYOUT = bindGroupLayoutSpec('mcpm-galaxy-points-layout', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(2, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(3, GPUShaderStage.VERTEX, 'read-only-storage'),
  bufferEntry(4, GPUShaderStage.VERTEX, 'uniform'),
]);

export async function createGalaxyOverlayPass(opts: {
  readonly device: GPUDevice;
  readonly targetFormat: GPUTextureFormat;
  readonly blend: GPUBlendState;
  readonly agents: AgentBuffers;
  readonly box: GridBox;
}): Promise<GalaxyOverlayPass> {
  const { device, agents } = opts;

  const camLayout = bindGroupLayout(device, CAMERA_LAYOUT);
  const pointLayout = bindGroupLayout(device, POINT_LAYOUT);

  const pipeline = await renderPipeline(device, {
    label: 'mcpm-galaxy-points',
    layout: [CAMERA_LAYOUT, POINT_LAYOUT],
    vertex: { module: pointsWgsl, entryPoint: 'vs' },
    fragment: {
      module: pointsWgsl,
      entryPoint: 'fs',
      // LAYER_BLEND: dots pile onto the trace rather than punching
      // through it, and the overlay never darkens what it sits over.
      targets: [{ format: opts.targetFormat, blend: opts.blend }],
    },
    primitive: { topology: 'triangle-list' },
  });

  const camBuffer = device.createBuffer({
    label: 'mcpm-galaxy-camera',
    size: MCPM_CAMERA_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const camF32 = new Float32Array(MCPM_CAMERA_BYTES / 4);

  const camBindGroup = device.createBindGroup({
    label: 'mcpm-galaxy-camera',
    layout: camLayout,
    entries: [{ binding: 0, resource: { buffer: camBuffer } }],
  });

  // OverlayParams: [intensity, radiusPx] + pad to the 16-byte minimum. The weight lane is
  // already mean 1 (buildOverlayCatalog), so no scale rides along.
  const overlayParams = device.createBuffer({
    label: 'mcpm-galaxy-overlay-params',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const overlayF32 = new Float32Array(4);

  const pointBindGroup = device.createBindGroup({
    label: 'mcpm-galaxy-points',
    layout: pointLayout,
    entries: [
      { binding: 0, resource: { buffer: agents.x } },
      { binding: 1, resource: { buffer: agents.y } },
      { binding: 2, resource: { buffer: agents.z } },
      { binding: 3, resource: { buffer: agents.weight } },
      { binding: 4, resource: { buffer: overlayParams } },
    ],
  });

  return {
    draw(
      encoder: GPUCommandEncoder,
      target: GPUTextureView,
      view: McpmCameraView,
      options: GalaxyOverlayOptions,
    ): void {
      writeMcpmCamera(camF32, opts.box, view);
      device.queue.writeBuffer(camBuffer, 0, camF32);
      overlayF32[0] = options.intensity;
      overlayF32[1] = options.pointSizePx;
      device.queue.writeBuffer(overlayParams, 0, overlayF32);

      const pass = encoder.beginRenderPass({
        label: 'mcpm-galaxy-points',
        colorAttachments: [{ view: target, loadOp: 'load', storeOp: 'store' }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, camBindGroup);
      pass.setBindGroup(1, pointBindGroup);
      // Instances, not vertices: agents.nDataPoints === agents.count here (overlayAgents
      // holds only catalog rows), so this draws every RAW loaded point.
      pass.draw(VERTICES_PER_POINT, agents.nDataPoints);
      pass.end();
    },
    dispose(): void {
      camBuffer.destroy();
      overlayParams.destroy();
    },
  };
}
