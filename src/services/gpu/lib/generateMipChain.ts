/**
 * generateMipChain — fill mip levels 1..N-1 from level 0 by a chain of 2×
 * downsample render passes (WebGPU has no generateMipmaps); `mipLevelCount`
 * sizes the texture. Without mips, `mipmapFilter: 'linear'` minifies straight
 * off level 0 and the body shimmers as it shrinks toward the glint handoff.
 * Caller's contract: the texture carries RENDER_ATTACHMENT (each level is one
 * pass's colour attachment) and the pipeline matches its format. The loop reads
 * `texture.mipLevelCount`, so it always matches what was allocated. One encoder,
 * one submit: passes run in order, so pass i reads what pass i-1 wrote.
 * @module
 */

import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { MIP_BLIT_LAYOUT } from './mipChainPipelines';

/**
 * Number of mip levels in a full chain for a `width` × `height` texture:
 * `floor(log2(max(w, h))) + 1`. The chain halves the larger side each level
 * until it reaches 1×1, so the count is driven by the longer edge. Callers pass
 * this to `createTexture({ mipLevelCount })`; `generateMipChain` then fills
 * every level below 0.
 */
export function mipLevelCount(width: number, height: number): number {
  return Math.floor(Math.log2(Math.max(width, height))) + 1;
}

/**
 * Fill `texture`'s mip levels 1..mipLevelCount-1 by rendering each as a
 * fullscreen 2× downsample of the level above. No-op for a single-level
 * texture. The texture must have been created with `RENDER_ATTACHMENT` usage
 * (see the module header). `pipeline` is the compiled `mipChainPipeline` for the
 * texture's format, awaited by the upload job.
 */
export function generateMipChain(
  device: GPUDevice,
  texture: GPUTexture,
  pipeline: GPURenderPipeline,
): void {
  // A single-level texture has nothing below level 0 to fill — bail before
  // building any GPU objects.
  if (texture.mipLevelCount <= 1) return;

  const sampler = device.createSampler({
    label: 'mipBlit-sampler',
    // Linear so the single tap averages the 2×2 parent texels (the box filter
    // for an exact halving). clamp-to-edge so the destination edge texels don't
    // wrap the parent when sampling near uv 0/1.
    magFilter: 'linear',
    minFilter: 'linear',
    addressModeU: 'clamp-to-edge',
    addressModeV: 'clamp-to-edge',
  });

  const layout = bindGroupLayout(device, MIP_BLIT_LAYOUT);

  // One encoder for the whole chain: passes run in submission order within a
  // command buffer, so level i is fully written before pass i+1 samples it.
  const encoder = device.createCommandEncoder({ label: 'generateMipChain-encoder' });

  for (let level = 1; level < texture.mipLevelCount; level++) {
    const srcView = texture.createView({
      label: `mipBlit-src-${level - 1}`,
      baseMipLevel: level - 1,
      mipLevelCount: 1,
    });
    const dstView = texture.createView({
      label: `mipBlit-dst-${level}`,
      baseMipLevel: level,
      mipLevelCount: 1,
    });

    const bindGroup = device.createBindGroup({
      label: `mipBlit-bg-${level}`,
      layout,
      entries: [
        { binding: 0, resource: srcView },
        { binding: 1, resource: sampler },
      ],
    });

    const pass = encoder.beginRenderPass({
      label: `mipBlit-pass-${level}`,
      colorAttachments: [
        {
          view: dstView,
          // The blit writes every texel of the child level, so the load is
          // irrelevant — 'clear' is the cheap default.
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
        },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(3, 1, 0, 0);
    pass.end();
  }

  device.queue.submit([encoder.finish()]);
}
