import { useEffect, useState } from 'react';
import { useTraceDispatch } from '../../store/hooks';
import { createTraceDrag } from '../../trace/utils/createTraceDrag';

/** The view's one drag, released wherever the pointer comes up. */
export function useTraceDrag(): ReturnType<typeof createTraceDrag> {
  const dispatch = useTraceDispatch();
  const [drag] = useState(() => createTraceDrag(dispatch));
  useEffect(() => {
    window.addEventListener('pointerup', drag.release);
    return () => window.removeEventListener('pointerup', drag.release);
  }, [drag]);
  return drag;
}
