/**
 * sampledColourFor — a render step's `SlabView.sampledColour`: each row the step
 * declares in `samples`, as its colour view if an earlier step of THIS view wrote it,
 * else `null`; `undefined` for a row the step never declared. Per view, not per frame:
 * a row every view rewrites (a dome face's) must never hand one view another's image.
 * Resolved once, when the step starts, so a later write can't change what it reads.
 */

import type { ReadyFrameContext } from '../../../@types/engine/frame/ReadyFrameContext';

export function sampledColourFor(
  declared: readonly string[],
  renderedInView: ReadonlySet<string>,
  renderTargets: ReadyFrameContext['renderTargets'],
): (row: string) => GPUTextureView | null | undefined {
  const resolved = new Map(
    declared.map((row) => [row, renderedInView.has(row) ? renderTargets.viewOf(row) : null]),
  );
  return (row) => resolved.get(row);
}
