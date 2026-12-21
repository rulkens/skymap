import type { BloomDef } from '../../../../../../@types/rendering/BloomDef';
import type { FoldKind } from '../../../../../../@types/rendering/FoldKind';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import FOLD from '../../../../shaders/bloom/foldFragment.wesl?static';
import { BLOOM_SLOTS } from '../../data/bloomUniformSlots.constants';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** Adds `kind`'s glow source (bloom0, streak1 or veil1) into the bound hdr target, scaled by `strength` (0 = no glow). */
export const drawBloomFold: DrawFn<
  BloomDef,
  [srcView: GPUTextureView, kind: FoldKind, strength: number]
> = (pass, bloom, srcView, kind, strength) => {
  drawBloomBlit(
    pass,
    bloom,
    bloom.pipelines.fold,
    BLOOM_SLOTS.fold[kind],
    srcView,
    FOLD.structs.FoldUniforms.uniform,
    { strength },
  );
};
