import { useCallback, useMemo, type ReactNode, memo } from 'react';
import GalaxyList from '../../components/GalaxyList/GalaxyList';
import { galaxyRequested } from '../../state/list/listSlice';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';

function TraceGalaxyListContainer(): ReactNode {
  const dispatch = useTraceDispatch();
  const subjects = useTraceSelector((s) => s.list.subjects);
  const activeId = useTraceSelector((s) => s.list.activeId);
  const error = useTraceSelector((s) => s.list.error);
  const galaxies = useMemo(
    () =>
      subjects.map((s) => ({
        ...s,
        names: [s.name.replace(' (full disc)', '')],
        unreadable: s.annotationError !== undefined,
        group: s.id.startsWith('full-') ? 'Full disc' : s.kind === 'dust' ? 'Dust maps' : 'Photos',
      })),
    [subjects],
  );
  const open = useCallback((id: string) => void dispatch(galaxyRequested(id)), [dispatch]);
  return (
    <GalaxyList
      galaxies={galaxies}
      activeId={activeId ?? undefined}
      onSelect={open}
      error={error}
    />
  );
}

export default memo(TraceGalaxyListContainer);
