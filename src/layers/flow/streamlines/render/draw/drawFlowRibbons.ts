import type { Mat4 } from 'wgpu-matrix';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { FlowSettings } from '../../../@types/FlowSettings';
import type { FlowFieldDef } from '../../@types/FlowFieldDef';
import type { FlowSim } from '../../@types/FlowSim';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { writeUniforms } from '../../../../../utils/gpu/writeUniforms';
import { TRAIL, RIBBON_WIDTH } from '../../data/flowFieldConstants';
import { FLOW_CAM_LAYOUT } from '../../data/flowUniformLayouts';
import { FLOW_MODE_CODE } from '../../data/flowModeCode';
import { clampFlowParams } from '../../utils/clampFlowParams';
import { flowFieldGpu } from '../../utils/flowFieldGpu';
import { FLOW_RENDER_LAYOUT } from '../layouts/flowRenderLayout';

// One bind group over the shared buffers, which live as long as the renderer.
const groups = new WeakMap<GPUBuffer, GPUBindGroup>();

/**
 * The ribbons, additively, into the open HDR pass: `2 * TRAIL` vertices per particle, `count`
 * instances. `opacity` (the layer's handed value, 0..1) folds into the pre-blend intensity so
 * the whole overlay fades with the toggle. No-op until a cube is uploaded.
 */
export const drawFlowRibbons: DrawFn<
  FlowFieldDef,
  [sim: FlowSim, viewProj: Mat4, viewportPx: Vec2, settings: FlowSettings, opacity: number]
> = (pass, flow, sim, viewProj, viewportPx, settings, opacity) => {
  const gpu = flowFieldGpu(flow);
  if (gpu === null) return;
  const { device, pipelines, resources } = flow;
  // Clamped at the point of use: the instance count must never exceed the MAX_PARTICLES buffers.
  const f = clampFlowParams(settings);
  writeUniforms(FLOW_CAM_LAYOUT, resources.camScratch, {
    mvp: viewProj,
    model: gpu.modelMatrix,
    width: RIBBON_WIDTH,
    aspect: viewportPx[0] / viewportPx[1],
    phase: sim.phase,
    mode: FLOW_MODE_CODE[f.mode],
    intensity: f.intensity * opacity,
    boundaryFadeWidth: f.boundaryFadeWidth,
  });
  device.queue.writeBuffer(
    resources.camUniforms,
    0,
    resources.camScratch as GPUAllowSharedBufferSource,
  );

  let group = groups.get(resources.camUniforms);
  if (group === undefined) {
    group = device.createBindGroup({
      label: 'flow-render-bg',
      layout: bindGroupLayout(device, FLOW_RENDER_LAYOUT),
      entries: [
        { binding: 0, resource: { buffer: resources.camUniforms } },
        { binding: 1, resource: { buffer: resources.trail } },
        { binding: 2, resource: { buffer: resources.part } },
      ],
    });
    groups.set(resources.camUniforms, group);
  }
  pass.setPipeline(pipelines.ribbon);
  pass.setBindGroup(0, group);
  pass.draw(2 * TRAIL, f.count);
};
