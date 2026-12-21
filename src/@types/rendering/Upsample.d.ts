/**
 * Upsample — the narrow shape `createUpsamplePass` needs from a GPU
 * upsample handle: encode a fullscreen blit of `srcView` into an already-open
 * pass. `AdditiveUpsample` (`./AdditiveUpsample.d.ts`) satisfies this
 * structurally; this type exists so the layer factory (and its tests) don't need the wider
 * handle shape.
 */

import type { LegacyRenderer } from './LegacyRenderer';

export type Upsample = LegacyRenderer & {
  draw(pass: GPURenderPassEncoder, srcView: GPUTextureView): void;
};
