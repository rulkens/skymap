/**
 * texturedDiskRenderer: oriented 3D galaxy disks, one instanced quad each. The corners are
 * tilted in world space (face-on by default, rotated by the position angle, inclined by
 * cos(i) = axisRatio) and then projected, which a screen-aligned billboard cannot do.
 * Per instance, 4 x vec4 (`quadInstanceLayout`): posSize, uvRect, (axisRatio, PA, fadeAlpha, _),
 * and the hi-res LOD tuple (layer index, crossfade, nucleus offset xy). The atlas and the hi-res
 * array arrive late through `bindTexturedDiskAtlas` / `bindTexturedDiskHiRes`; drawing waits for both.
 */

import type { TexturedDiskRenderer } from '../@types/TexturedDiskRenderer';
import type { TexturedDiskPipelineOptions } from '../@types/TexturedDiskPipelineOptions';
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import { registry } from '../../../../../services/gpu/resources/registry';
import { samplerSpec } from '../../../../../services/gpu/resources/samplerSpec';
import { scratch } from '../../../../../services/gpu/resources/scratch';
import { uniformRing } from '../../../../../services/gpu/resources/uniformRing';
import { vertexBuffer } from '../../../../../services/gpu/resources/vertexBuffer';
import { BYTES_PER_INSTANCE } from '../../quad/data/quadInstanceLayout';
import { TEXTURED_DISK_MAX_INSTANCES } from '../data/texturedDiskMaxInstances';
import { TEXTURED_DISK_UNIFORM_LAYOUT } from '../data/texturedDiskUniformLayout';
import { texturedDiskPipeline } from './pipelines/texturedDiskPipeline';

const LINEAR_CLAMP: Pick<
  GPUSamplerDescriptor,
  'magFilter' | 'minFilter' | 'addressModeU' | 'addressModeV'
> = {
  magFilter: 'linear',
  minFilter: 'linear',
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
};

export function createTexturedDiskRenderer(
  device: GPUDevice,
  opts: TexturedDiskPipelineOptions,
): TexturedDiskRenderer {
  const bytes = TEXTURED_DISK_UNIFORM_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'textured-disks',
      specs: { disk: texturedDiskPipeline(opts) },
      resources: {
        // One buffer per view slot: the sky-capture sweep's draws (one per face, one submit) each
        // carry their own camera. The instance buffer needs no ring, every draw re-uploads the
        // same disks (computed once per frame, upstream of the sweep).
        uniforms: uniformRing('disk-uniforms', bytes),
        uniformScratch: scratch('disk-uniform-scratch', () => new Float32Array(bytes / 4)),
        instances: vertexBuffer('disk-instances', TEXTURED_DISK_MAX_INSTANCES * BYTES_PER_INSTANCE),
        instanceScratch: scratch(
          'disk-instance-scratch',
          () => new Float32Array((TEXTURED_DISK_MAX_INSTANCES * BYTES_PER_INSTANCE) / 4),
        ),
        views: registry<string, GPUTextureView>('disk-views'),
        atlasSampler: samplerSpec('disk-sampler', LINEAR_CLAMP),
        hiResSampler: samplerSpec('disk-hires-sampler', LINEAR_CLAMP),
      },
    }),
  );
}
