/**
 * compositorVariants — the pipelines the frame program can reach: each composite
 * step's (blend, dest format), plus each copy's `replace` into its source's
 * format. A tone-mapped step also gets its film variant, since film is a
 * per-frame toggle the program's placeholder tone does not carry.
 */

import type { CompositorVariant } from '../../../@types/rendering/CompositorVariant';
import type { RenderTargetSpec } from '../../../@types/engine/frame/RenderTargetSpec';
import { composeRenderTargetRows } from '../../engine/layer/composeRenderTargetRows';
import { MAX_PROGRAM } from '../../engine/frame/timing/maxProgram';
import { compositorKey } from './compositorPipelines';

export function compositorVariants(
  swapFormat: GPUTextureFormat,
  layerTargets: readonly (readonly RenderTargetSpec[])[],
): readonly CompositorVariant[] {
  const rows = composeRenderTargetRows(swapFormat, layerTargets);
  const formatOf = (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row) throw new Error(`compositorVariants: no render target '${id}'`);
    return row.format;
  };
  const variants = new Map<string, CompositorVariant>();
  const add = (variant: CompositorVariant) =>
    variants.set(compositorKey(variant.blend, variant.format, variant.film), variant);
  for (const step of MAX_PROGRAM) {
    if (step.kind === 'copy') {
      add({ blend: 'replace', format: formatOf(step.source), film: false });
    } else if (step.kind === 'composite') {
      const { blend, dest, tone } = step.step;
      const format = formatOf(dest);
      add({ blend, format, film: false });
      if (tone) add({ blend, format, film: true });
    }
  }
  return [...variants.values()];
}
