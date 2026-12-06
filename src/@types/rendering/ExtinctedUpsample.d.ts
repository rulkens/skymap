/**
 * ExtinctedUpsample — `AdditiveUpsample` with the dust's full column applied per pixel, for a
 * glow that lies behind all the measured dust. `extinction` is the consumer's
 * `ExtinctionBinding.bindGroupFor(view, extinction)`, so the τ = 0 placeholder leaves the plain blit.
 * No `destroy`: it holds no texture or buffer.
 */

export type ExtinctedUpsample = {
  draw(pass: GPURenderPassEncoder, halfResView: GPUTextureView, extinction: GPUBindGroup): void;
};
