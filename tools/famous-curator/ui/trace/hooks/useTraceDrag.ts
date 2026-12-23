import { useEffect, useRef, useState } from 'react';
import type { GalaxyOutline } from '../../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import type { GalaxyCurveNode } from '../../../../../src/@types/galaxy/GalaxyCurveNode';
import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceDragTarget } from '../../../@types/trace/TraceDragTarget';
import type { TraceSelection } from '../../../@types/trace/TraceSelection';
import { applyDrag } from '../utils/applyDrag';
import { normaliseOutline } from '../../../../../src/layers/milkyWay/document/utils/normaliseOutline';
import { createCursorStore } from '../utils/createCursorStore';
import { insertNode } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/insertNode';
import { setNodeWidth } from '../../../../../src/layers/milkyWay/document/utils/arms/nodes/setNodeWidth';
import { useStableCallback } from './useStableCallback';

/** The pointer over either panel: where it is, and what it is dragging. */
export function useTraceDrag(opts: {
  edit: (change: (d: TraceDoc) => TraceDoc, stroke?: string) => void;
  endStroke: () => void;
  select: (patch: Partial<TraceSelection>) => void;
  traceCurves: readonly GalaxyArmCurve[];
  centre: readonly GalaxyOutline[];
}) {
  const [cursor] = useState(createCursorStore);
  const cursorRef = useRef<TraceMark | null>(null);
  const dragging = useRef<TraceDragTarget | null>(null);
  // The curve a wheel gesture is widening; its band shows even with widths off.
  const [scrolled, setScrolled] = useState<number | null>(null);
  // The newest pointer position not yet applied, and the frame that will apply it.
  const waiting = useRef<{ at: TraceMark; frame: number } | null>(null);

  const apply = useStableCallback((): void => {
    if (!waiting.current) return;
    const { at, frame } = waiting.current;
    cancelAnimationFrame(frame);
    waiting.current = null;
    cursor.set(at);
    const target = dragging.current;
    if (!target) return;
    opts.edit(
      (d) =>
        applyDrag(
          target.type === 'ellipse' ? d : { ...d, arms: d.arms ?? opts.traceCurves },
          target,
          at,
          opts.centre,
        ),
      'drag',
    );
  });

  const release = useStableCallback((): void => {
    apply();
    // Only now: swapping the axes under a held handle would hand the pointer the other one.
    const held = dragging.current;
    if (held?.type === 'ellipse') {
      opts.edit((d) => {
        const e = d.centre?.[held.index];
        if (!e || e.a >= e.b) return d;
        const centre = d.centre!.map((old, i) => (i === held.index ? normaliseOutline(e) : old));
        return { ...d, centre };
      }, 'drag');
    }
    dragging.current = null;
    opts.endStroke();
  });
  useEffect(() => {
    window.addEventListener('pointerup', release);
    return () => window.removeEventListener('pointerup', release);
  }, [release]);

  const grab = useStableCallback((target: TraceDragTarget, e: React.PointerEvent): void => {
    e.stopPropagation();
    apply();
    dragging.current = target;
    if (target.type === 'ellipse') {
      opts.select({ ellipse: target.index, curve: null, node: null });
    } else opts.select({ node: target.node });
  });

  /** Adds a point to a line and holds it; the drag that follows is the same undo step. */
  const insert = useStableCallback(
    (curve: number, nodes: readonly GalaxyCurveNode[], at: number): void => {
      apply();
      const next = insertNode(nodes, at);
      const node = Math.floor(at) + 1;
      dragging.current = { type: 'node', curve, node };
      opts.edit(
        (d) => ({
          ...d,
          arms: (d.arms ?? opts.traceCurves).map((c, i) =>
            i === curve ? { ...c, nodes: next } : c,
          ),
        }),
        'drag',
      );
      opts.select({ node, ellipse: null });
    },
  );

  /** One wheel step over a point; the steps up to `endScroll` are one undo step. */
  const scrollWidth = useStableCallback((curve: number, node: number, factor: number): void => {
    apply();
    opts.edit((d) => {
      const all = d.arms ?? opts.traceCurves;
      const held = all[curve]?.nodes[node];
      if (!held) return d;
      const nodes = setNodeWidth(all[curve]!.nodes, node, held.width * factor);
      return { ...d, arms: all.map((c, i) => (i === curve ? { ...c, nodes } : c)) };
    }, 'wheel');
    opts.select({ node, ellipse: null });
    setScrolled(curve);
  });

  const endScroll = useStableCallback((): void => {
    opts.endStroke();
    setScrolled(null);
  });

  /** Any number of moves in a frame cost one update. */
  const point = useStableCallback((at: TraceMark): void => {
    cursorRef.current = at;
    const frame = waiting.current?.frame ?? requestAnimationFrame(apply);
    waiting.current = { at, frame };
  });

  const cursorNow = (): TraceMark | null => cursorRef.current;
  return { cursor, cursorNow, grab, insert, point, release, scrolled, scrollWidth, endScroll };
}
