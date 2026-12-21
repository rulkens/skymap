import type { BloomDef } from '../../../../../../@types/rendering/BloomDef';
import type { FoldKind } from '../../../../../../@types/rendering/FoldKind';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import FOLD from '../../../../shaders/bloom/foldFragment.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { BLOOM_UNIFORM_SCRATCH } from '../../data/bloomUniformScratch';
import { BLOOM_SLOTS } from '../../data/bloomUniformSlots';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** Adds `kind`'s glow source (bloom0, streak1 or veil1) into the bound hdr target, scaled by `strength` (0 = no glow). */
export function drawBloomFold(
  pass: GPURenderPassEncoder,
  bloom: Ready<BloomDef>,
  srcView: GPUTextureView,
  kind: FoldKind,
  strength: number,
): void {
  writeUniforms(FOLD.structs.FoldUniforms.uniform, BLOOM_UNIFORM_SCRATCH, { strength });
  drawBloomBlit(pass, bloom, bloom.pipelines.fold, BLOOM_SLOTS.fold[kind], srcView);
}
