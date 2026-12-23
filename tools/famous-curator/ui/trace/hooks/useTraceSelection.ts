import { useEffect, useState } from 'react';
import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceSelection } from '../../../@types/trace/TraceSelection';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';
import { joinCurves } from '../../../../../src/layers/milkyWay/document/utils/arms/joinCurves';

const NOTHING: TraceSelection = {
  curve: null,
  node: null,
  ellipse: null,
  pending: null,
  draft: null,
};

/** What keys and clicks act on, including a join or parent waiting for its second curve. */
export function useTraceSelection(
  subject: TraceSubject | null,
  edit: (change: (d: TraceDoc) => TraceDoc) => void,
  traceCurves: readonly GalaxyArmCurve[],
) {
  const [selection, setSelection] = useState<TraceSelection>(NOTHING);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    setSelection({ ...NOTHING, curve: subject?.trace?.arms.length ? 0 : null });
    setHover(null);
  }, [subject]);

  const select = (patch: Partial<TraceSelection>): void =>
    setSelection((s) => ({ ...s, ...patch }));

  const pick = (index: number): void => {
    const from = selection.curve;
    if (selection.pending && from !== null && from !== index) {
      const pending = selection.pending;
      edit((d) => {
        const base = d.arms ?? traceCurves;
        const [held, hit] = [base[from]!.id, base[index]!.id];
        const next =
          pending === 'join'
            ? joinCurves(base, held, hit)
            : base.map((c) => (c.id === held ? { ...c, parent: hit, kind: 'spur' as const } : c));
        return { ...d, arms: next };
      });
      // Joining removes `index`, so a later curve moves down one.
      select({ pending: null, curve: pending === 'join' && index < from ? from - 1 : from });
      return;
    }
    select({ curve: index, node: null, ellipse: null, pending: null });
  };

  return { selection, select, pick, hover, setHover };
}
