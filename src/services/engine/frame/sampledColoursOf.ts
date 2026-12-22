import type { ReadyFrameContext } from '../../../@types/engine/frame/ReadyFrameContext';
import { NOTHING_SAMPLED } from '../../../data/rendering/nothingSampled.constants';

/**
 * A pass's `sampled` prop: each row it declares in `samples`, as its colour view if an earlier
 * step of THIS view wrote it this frame, in any batch, and `null` otherwise. Per view, not per
 * frame: a row every view rewrites (a dome face's) never hands one view another's image.
 */
export function sampledColoursOf(
  samples: readonly string[] | undefined,
  writtenInView: ReadonlySet<string>,
  renderTargets: ReadyFrameContext['renderTargets'],
): { readonly [row: string]: GPUTextureView | null } {
  if (samples === undefined) return NOTHING_SAMPLED;
  return Object.fromEntries(
    samples.map((row) => [row, writtenInView.has(row) ? renderTargets.viewOf(row) : null]),
  );
}
