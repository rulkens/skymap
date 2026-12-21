/** texturedDiskPipelines — the textured disks' shaders and `@group(0)` layout, fed to the quad factory. */

import vsCode from '../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/vertex.wesl?static';
import fsCode from '../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/fragment.wesl?static';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const TEXTURED_DISK_VERTEX: ShaderSource = { label: 'disk.vertex', code: vsCode };
export const TEXTURED_DISK_FRAGMENT: ShaderSource = { label: 'disk.fragment', code: fsCode };

/** Atlas at 1-2 and the hi-res `texture_2d_array` pair at 3-4, matching the fragment shader's bindings. */
export const TEXTURED_DISK_LAYOUT = bindGroupLayoutSpec('disk-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
  {
    binding: 3,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: '2d-array' },
  },
  { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);
