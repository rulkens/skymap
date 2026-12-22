/**
 * sampledColourFor — a render step's `SlabView.sampledColour`: a row one of the step's
 * passes declares in `samples`, as its colour view if an earlier step of THIS view wrote it
 * this frame, in any batch; `null` otherwise. Per view, not per frame: a row every view
 * rewrites (a dome face's) never hands one view another's image. A row nobody declared
 * throws: `null` is a real state (mono rigs, capture views), so a forgotten declaration
 * must not read as one. Resolved once, when the step starts, so a later write can't change
 * what it reads.
 */

import type { ReadyFrameContext } from '../../../@types/engine/frame/ReadyFrameContext';

export function sampledColourFor(
  declared: readonly string[],
  renderedInView: ReadonlySet<string>,
  renderTargets: ReadyFrameContext['renderTargets'],
): (row: string) => GPUTextureView | null {
  const resolved = new Map(
    declared.map((row) => [row, renderedInView.has(row) ? renderTargets.viewOf(row) : null]),
  );
  return (row) => {
    const view = resolved.get(row);
    if (view === undefined) {
      throw new Error(`sampledColour: '${row}' is in the \`samples\` of no pass of this step`);
    }
    return view;
  };
}
