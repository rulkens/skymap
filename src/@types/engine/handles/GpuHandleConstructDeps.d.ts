import type { FadeUniformsBgl } from '../../rendering/FadeUniformsBgl';
import type { SourceUniformsBgl } from '../../rendering/SourceUniformsBgl';
import type { FocusUniformsBgl } from '../../rendering/FocusUniformsBgl';
import type { GpuContext } from '../../../../packages/shared/src/@types/rendering/GpuContext';
import type { LoadedFontAtlases } from '../../rendering/LoadedFontAtlases';

// Shared prerequisites every row's `construct` may read — and ONLY what a
// row may read: a `construct` closure must close over nothing but its
// `state`/`deps` parameters (no capturing an outer `device` local, say),
// so every row's real inputs stay legible from its own signature. Rows never
// read each other's handles (`state.gpu.<key>`): their GPU inputs come from
// `deps.*` only.
//
// `ctx` bundles device/context/canvas/format/hdrCapable as one `GpuContext`
// rather than four+ separate fields: most renderer factories already take a
// `GpuContext` first argument, so rows pass `deps.ctx` straight through
// instead of re-spreading it from parts.
export type GpuHandleConstructDeps = {
  readonly ctx: GpuContext;
  readonly fadeBgl: FadeUniformsBgl;
  readonly sourceBgl: SourceUniformsBgl;
  readonly focusBgl: FocusUniformsBgl;
  readonly fontAtlases: LoadedFontAtlases;
  /** The split-sum environment BRDF, fetched + uploaded once by `initGpu`. */
  readonly envBrdfLut: GPUTexture;
};
