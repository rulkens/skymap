/**
 * createLeaderRenderer — the leader lines and end dots of the anatomy labels. The app has no
 * screen-space line renderer a label could borrow (its own leaders only run from a label straight
 * up to its subject), so this is the small one the bench needs: a quad per leader and a quad per
 * dot, instanced over one buffer, in device px, drawn into the present pass after the text.
 */
import vertexCode from '../../../../../src/services/gpu/shaders/eyeBench/leader/vertex.wesl?static';
import fragmentCode from '../../../../../src/services/gpu/shaders/eyeBench/leader/fragment.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../../src/services/gpu/lib/blendStates';
import { createShaderModuleWithDevLog } from '../../../../shared/src/services/gpu/shaderCompileLogger';
import type { LeaderRenderer } from '../../../@types/anatomy/LeaderRenderer';

const FLOATS_PER_LEADER = 8;
const UNIFORM_FLOATS = 4;

export function createLeaderRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
  capacity: number,
): LeaderRenderer {
  const bindGroupLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
    ],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [bindGroupLayout] });
  const vertexModule = createShaderModuleWithDevLog(device, vertexCode, 'eye-bench-leader-vs');
  const fragmentModule = createShaderModuleWithDevLog(device, fragmentCode, 'eye-bench-leader-fs');
  const pipeline = (entryPoint: 'vsLine' | 'vsDot') =>
    device.createRenderPipeline({
      label: `eye-bench-${entryPoint}`,
      layout,
      vertex: {
        module: vertexModule,
        entryPoint,
        buffers: [
          {
            arrayStride: FLOATS_PER_LEADER * 4,
            stepMode: 'instance',
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x4' },
              { shaderLocation: 1, offset: 16, format: 'float32x4' },
            ],
          },
        ],
      },
      fragment: {
        module: fragmentModule,
        entryPoint: 'fs',
        targets: [{ format: targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
      },
      primitive: { topology: 'triangle-strip' },
    });
  const linePipeline = pipeline('vsLine');
  const dotPipeline = pipeline('vsDot');

  const instances = device.createBuffer({
    label: 'eye-bench-leaders',
    size: capacity * FLOATS_PER_LEADER * 4,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  const uniformBuffer = device.createBuffer({
    label: 'eye-bench-leader-uniforms',
    size: UNIFORM_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const bindGroup = device.createBindGroup({
    layout: bindGroupLayout,
    entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
  });
  const staging = new Float32Array(capacity * FLOATS_PER_LEADER);
  let count = 0;

  return {
    set(leaders, viewportPx, widthPx, dotRadiusPx) {
      count = Math.min(leaders.length, capacity);
      for (let i = 0; i < count; i++) staging.set(leaders[i]!, i * FLOATS_PER_LEADER);
      device.queue.writeBuffer(instances, 0, staging, 0, count * FLOATS_PER_LEADER);
      device.queue.writeBuffer(
        uniformBuffer,
        0,
        new Float32Array([viewportPx[0], viewportPx[1], widthPx, dotRadiusPx]),
      );
    },
    draw(pass) {
      if (count === 0) return;
      pass.setBindGroup(0, bindGroup);
      pass.setVertexBuffer(0, instances);
      pass.setPipeline(linePipeline);
      pass.draw(4, count);
      pass.setPipeline(dotPipeline);
      pass.draw(4, count);
    },
  };
}
