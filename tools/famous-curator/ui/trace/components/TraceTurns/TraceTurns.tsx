import type { ReactNode } from 'react';

// A panel that runs angle across shows each shape again up to two turns to either side.
const OFFSETS = [-2, -1, 0, 1, 2];

type TraceTurnsProps = { wrap: number | null; children: ReactNode };

/**
 * The copies of one shape across the turns. The same element objects go into every copy, so
 * call this from inside a shape: its paths are then built once however many copies show them.
 */
export function TraceTurns({ wrap, children }: TraceTurnsProps) {
  if (!wrap) return children;
  return OFFSETS.map((turn) => (
    <g key={turn} transform={`translate(${turn * wrap} 0)`}>
      {children}
    </g>
  ));
}
