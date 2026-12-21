import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** Both modules' io.wesl `Uniforms`, read by vertex and fragment; each pass binds its own buffer. */
export const MILKY_WAY_CLOUD_LAYOUT = bindGroupLayoutSpec('milkyWayCloud-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);
