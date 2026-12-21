/**
 * createGradePipeline — the one tool-only post pipeline: saturation /
 * vignette / optional gamma encode (`shaders/tools/galaxyRenderer/grade/`), none of which the
 * app has. `encodePost` skips the pass entirely at identity settings (the
 * default — see `gradeIsActive`), so it costs nothing in the app-parity
 * configuration.
 */
import { bindGroupLayoutOf } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import gradeVertexWgsl from '../../../../../src/services/gpu/shaders/tools/galaxyRenderer/grade/vertex.wesl?static';
import gradeFragmentWgsl from '../../../../../src/services/gpu/shaders/tools/galaxyRenderer/grade/fragment.wesl?static';

/** Fragment-only: grade's `vs` reads no binding. The scratch view is the sampled LDR tonemap output. */
export const GRADE_LAYOUT = bindGroupLayoutOf(gradeFragmentWgsl, 0);

export type GradePipelineDeps = {
  readonly device: GPUDevice;
  readonly swapFormat: GPUTextureFormat;
};

export type GradePipeline = {
  readonly gradePipe: GPURenderPipeline;
  readonly gradeSampler: GPUSampler;
};

export async function createGradePipeline(deps: GradePipelineDeps): Promise<GradePipeline> {
  const { device, swapFormat } = deps;
  const gradePipe = await renderPipeline(device, {
    label: 'galaxy:gradePipe',
    layout: [GRADE_LAYOUT],
    vertex: { module: gradeVertexWgsl, entryPoint: 'vs' },
    fragment: { module: gradeFragmentWgsl, entryPoint: 'fs', targets: [{ format: swapFormat }] },
    primitive: { topology: 'triangle-list' },
  });
  const gradeSampler = device.createSampler({
    label: 'galaxy:gradeSampler',
    magFilter: 'nearest',
    minFilter: 'nearest',
  });
  return { gradePipe, gradeSampler };
}
