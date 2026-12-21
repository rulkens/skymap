import type { BodyBinding } from './BodyBinding';

/**
 * One body's private GPU resources, wired to the SHARED pipelines by its own bind groups. Each
 * body owns its LUTs, uniform buffers and bind groups (~300 KiB), because `queue.writeBuffer`
 * interleaved with `submit` does NOT preserve order: a shared per-frame buffer would let a later
 * body's write corrupt an earlier body's draw.
 */
export type AtmosphereBundle = {
  transmittanceTex: GPUTexture;
  multiScatterTex: GPUTexture;
  skyViewTex: GPUTexture;
  /** The transmittance and multi-scatter LUTs are written (`ensureAtmosphereBaked`); they never change after. */
  baked: boolean;
  /** `null` while the body binds the shared 1x1 transparent placeholder. */
  ringTexture: GPUTexture | null;
  scatteringBuffer: GPUBuffer;
  skyViewParamsBuffer: GPUBuffer;
  shellUniformBuffer: GPUBuffer;
  /** Per-body for the `writeBuffer` ordering reason above; km-to-local differs per row. */
  depthFrameBuffer: GPUBuffer;
  transmittanceBindGroup: GPUBindGroup;
  multiScatterBindGroup: GPUBindGroup;
  skyViewBindGroup: GPUBindGroup;
  /** The last sky-view bake: its target texture and its record. Keyed on the texture, so a
   *  recreated `skyViewTex` invalidates it with no reset to remember. */
  skyViewBaked: { readonly texture: GPUTexture; readonly record: Float32Array } | null;
  /** Built at first draw, nulled when invalidated: it binds a depth view only the draw knows. */
  shellBindGroup: GPUBindGroup | null;
  /** Identity, not size, keys the rebuild: it always changes on a reallocation. */
  shellDepthView: GPUTextureView | null;
  /** The probe-face twins of the four fields above: a face must neither share the main
   *  draw's writes nor flip its depth-keyed group every frame. */
  probeUniformBuffer: GPUBuffer;
  probeDepthFrameBuffer: GPUBuffer;
  probeBindGroup: GPUBindGroup | null;
  probeDepthView: GPUTextureView | null;
  /** The inside-the-shell half: the froxel bake and apply groups over the same LUTs. */
  aerial: BodyBinding;
};
