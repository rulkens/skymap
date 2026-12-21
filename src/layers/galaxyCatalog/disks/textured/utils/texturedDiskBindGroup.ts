import type { Resourced } from '../../../../../@types/rendering/Resourced';
import type { TexturedDiskDef } from '../@types/TexturedDiskDef';
import type { TexturedDiskViews } from '../@types/TexturedDiskViews';
import type { TexturedDiskRenderer } from '../@types/TexturedDiskRenderer';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../../services/gpu/resources/sizedBufferBinding';
import { UNIFORM_SLOT_STRIDE } from '../../../../../services/gpu/resources/uniformSlotStride';
import { TEXTURED_DISK_UNIFORM_LAYOUT } from '../render/uniforms/texturedDiskUniforms';
import { TEXTURED_DISK_LAYOUT } from '../render/layouts/texturedDiskLayout';

/** This view slot's `@group(0)`, or null until both the atlas and the hi-res view are bound. */
export function texturedDiskBindGroup(
  disks: Resourced<TexturedDiskDef>,
  views: TexturedDiskViews,
  viewSlot: number,
): GPUBindGroup | null {
  const { device, resources } = disks;
  const { atlas, hiRes } = views;
  if (atlas === null || hiRes === null) return null;
  return bindGroup(device, TEXTURED_DISK_LAYOUT, {
    uniforms: sizedBufferBinding(
      resources.uniforms,
      TEXTURED_DISK_UNIFORM_LAYOUT.size,
      viewSlot * UNIFORM_SLOT_STRIDE,
    ),
    atlasTex: atlas,
    atlasSmp: resources.atlasSampler,
    hiResTex: hiRes,
    hiResSmp: resources.hiResSampler,
  });
}
