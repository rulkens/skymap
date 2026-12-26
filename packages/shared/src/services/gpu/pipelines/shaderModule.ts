import type { ShaderSource } from '../../../@types/rendering/pipelines/ShaderSource';
import { createShaderModuleWithDevLog } from '../shaderCompileLogger';

const cache = new WeakMap<GPUDevice, WeakMap<ShaderSource, GPUShaderModule>>();

export function shaderModule(device: GPUDevice, source: ShaderSource): GPUShaderModule {
  let perDevice = cache.get(device);
  if (!perDevice) cache.set(device, (perDevice = new WeakMap()));
  let module = perDevice.get(source);
  if (!module) {
    module = createShaderModuleWithDevLog(device, source.code, source.label);
    perDevice.set(source, module);
  }
  return module;
}
