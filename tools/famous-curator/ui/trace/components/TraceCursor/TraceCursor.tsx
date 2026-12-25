import { useSyncExternalStore, type ReactNode } from 'react';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import type { createCursorStore } from '../../utils/createCursorStore';

export type TraceCursorProps = {
  readonly store: ReturnType<typeof createCursorStore>;
  readonly frame: PanelFrame;
  readonly px: number;
};

/** The crosshair where the pointer is, in whichever panel it is over. */
function TraceCursor({ store, frame, px }: TraceCursorProps): ReactNode {
  const at = useSyncExternalStore(store.subscribe, store.get);
  if (!at) return null;
  const [rawX, y] = frame.toPanel(at.angle, at.radius);
  const x = frame.wrap ? ((rawX % frame.wrap) + frame.wrap) % frame.wrap : rawX;
  return (
    <path
      d={`M${x - 12 * px} ${y}h${8 * px}m${8 * px} 0h${8 * px}M${x} ${y - 12 * px}v${8 * px}m0 ${8 * px}v${8 * px}`}
      stroke="var(--structure-line)"
      fill="none"
      vectorEffect="non-scaling-stroke"
      pointerEvents="none"
    />
  );
}

export default TraceCursor;
