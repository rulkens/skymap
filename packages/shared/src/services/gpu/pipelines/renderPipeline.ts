import type { RenderPipelineSpec } from '../../../@types/rendering/pipelines/RenderPipelineSpec';
import { countCompile } from './compilesInFlight';
import { pipelineLayout } from './pipelineLayout';
import { shaderModule } from './shaderModule';

/** Async so the compile runs off the main thread; the only creator of render pipelines. */
export function renderPipeline(
  device: GPUDevice,
  spec: RenderPipelineSpec,
): Promise<GPURenderPipeline> {
  const { layout, vertex, fragment, ...rest } = spec;
  return countCompile(
    device,
    device.createRenderPipelineAsync({
      ...rest,
      layout: pipelineLayout(device, spec.label, layout),
      vertex: {
        ...vertex,
        module: shaderModule(device, vertex.module),
        buffers: vertex.buffers && [...vertex.buffers],
      },
      fragment: fragment && {
        ...fragment,
        module: shaderModule(device, fragment.module),
        targets: [...fragment.targets],
      },
    }),
  );
}
