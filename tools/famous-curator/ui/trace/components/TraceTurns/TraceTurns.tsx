import type { ReactNode } from 'react';
import { TURN_OFFSETS } from './data/turnOffsets.constant';

export type TraceTurnsProps = { wrap: number | null; children: ReactNode };

/**
 * The copies of one shape across the turns. The same element objects go into every copy, so
 * call this from inside a shape: its paths are then built once however many copies show them.
 */
function TraceTurns({ wrap, children }: TraceTurnsProps): ReactNode {
  if (!wrap) return children;
  return TURN_OFFSETS.map((turn) => (
    <g key={turn} transform={`translate(${turn * wrap} 0)`}>
      {children}
    </g>
  ));
}

export default TraceTurns;
