import { useCallback, useEffect, useState } from 'react';
import type { TraceStatus } from '../../../@types/trace/TraceStatus';
import type { TraceSubjectEntry } from '../../../@types/trace/TraceSubjectEntry';
import { fetchOk } from '../utils/fetchOk';

const KEY = 'curator.trace.galaxy';

// Coming back from the crop view lands on the galaxy that was open.
const firstId = (): string | null =>
  /^#trace\/([\w-]+)/.exec(location.hash)?.[1] ?? localStorage.getItem(KEY);

/** The galaxy list and which one is open, held in the address. */
export function useTraceList(beforeLeaving: () => Promise<void>): {
  subjects: readonly TraceSubjectEntry[];
  activeId: string | null;
  open: (id: string) => void;
  step: (by: number) => void;
  setStatus: (id: string, status: TraceStatus) => void;
} {
  const [subjects, setSubjects] = useState<readonly TraceSubjectEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(firstId);

  useEffect(() => {
    void fetchOk('/api/trace/subjects')
      .then((r) => r.json())
      .then((r: { subjects: TraceSubjectEntry[] }) => {
        setSubjects(r.subjects);
        setActiveId((id) => id ?? r.subjects[0]?.id ?? null);
      });
  }, []);
  useEffect(() => {
    if (!activeId) return;
    history.replaceState(null, '', `#trace/${activeId}`);
    localStorage.setItem(KEY, activeId);
  }, [activeId]);

  // The write lands before the next read, so coming straight back shows it.
  const open = (id: string): void => void beforeLeaving().then(() => setActiveId(id));
  const step = (by: number): void => {
    const at = subjects.findIndex((s) => s.id === activeId);
    const next = subjects[(at + by + subjects.length) % subjects.length];
    if (next) open(next.id);
  };
  const setStatus = useCallback(
    (id: string, status: TraceStatus): void =>
      // The same list back when nothing changed, or every edit would re-render the app twice.
      setSubjects((all) =>
        all.some((s) => s.id === id && s.status !== status)
          ? all.map((s) => (s.id === id ? { ...s, status } : s))
          : all,
      ),
    [],
  );
  return { subjects, activeId, open, step, setStatus };
}
