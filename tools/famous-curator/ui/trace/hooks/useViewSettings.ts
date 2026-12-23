import { useEffect, useState } from 'react';
import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { DEFAULT_VIEW_SETTINGS } from '../data/defaultViewSettings';

const KEY = 'curator.trace.view';

export function useViewSettings(): [
  TraceViewSettings,
  (patch: Partial<TraceViewSettings>) => void,
] {
  const [view, setView] = useState<TraceViewSettings>(() => {
    // `unwrapped` is the polar view's name in settings stored before it was renamed.
    const { unwrapped, ...stored } = JSON.parse(
      localStorage.getItem(KEY) ?? '{}',
    ) as Partial<TraceViewSettings> & { unwrapped?: boolean };
    return {
      ...DEFAULT_VIEW_SETTINGS,
      ...(unwrapped === undefined ? {} : { polar: unwrapped }),
      ...stored,
    };
  });
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(view));
  }, [view]);
  return [view, (patch) => setView((v) => ({ ...v, ...patch }))];
}
