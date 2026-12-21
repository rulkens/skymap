import type { ComputePipelineSpec } from '../../../@types/rendering/pipelines/ComputePipelineSpec';
import type { PipelineCompile } from '../../../@types/rendering/pipelines/PipelineCompile';
import type { PipelineSpec } from '../../../@types/rendering/pipelines/PipelineSpec';
import { pipelineLayout } from './pipelineLayout';
import { shaderModule } from './shaderModule';
import { specKey } from './specKey';

const caches = new WeakMap<GPUDevice, Map<string, PipelineCompile>>();

/**
 * The one compile of `spec` on `device`, started on first ask and shared by every caller,
 * so a job and a row never compile twice. Specs equal by content share it (`specKey`). Async so it runs off the main
 * thread. A failure logs once and is never retried: a WGSL or descriptor error
 * fails the same way every time, so a per-frame retry would recompile in a loop.
 */
export function compilePipeline(device: GPUDevice, spec: PipelineSpec): PipelineCompile {
  let cache = caches.get(device);
  if (!cache) caches.set(device, (cache = new Map()));
  const key = specKey(spec);
  let compile = cache.get(key);
  if (!compile) {
    const promise = create(device, spec);
    compile = { promise, value: null, failed: false };
    const entry = compile;
    promise.then(
      (v) => {
        entry.value = v;
      },
      (error: unknown) => {
        entry.failed = true;
        console.error(`[${spec.label}] pipeline compile failed`, error);
      },
    );
    cache.set(key, compile);
  }
  return compile;
}

function create(
  device: GPUDevice,
  spec: PipelineSpec,
): Promise<GPURenderPipeline | GPUComputePipeline> {
  if ('compute' in spec) {
    const c: ComputePipelineSpec = spec;
    return device.createComputePipelineAsync({
      label: c.label,
      layout: pipelineLayout(device, c.label, c.layout),
      compute: { ...c.compute, module: shaderModule(device, c.compute.module) },
    });
  }
  const { layout, vertex, fragment, ...rest } = spec;
  return device.createRenderPipelineAsync({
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
  });
}
