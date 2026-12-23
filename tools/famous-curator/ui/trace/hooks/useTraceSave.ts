import { useCallback, useEffect, useRef, useState } from 'react';
import type { GalaxyAnnotation } from '../../../../@types/galaxyStructure/GalaxyAnnotation';
import { fetchOk } from '../utils/fetchOk';

const DELAY_MS = 400;

/**
 * Writes the annotation shortly after each change. `flush` writes a waiting one now, before the
 * galaxy changes; writes run one after another so an older one never lands last.
 */
export function useTraceSave(): {
  save: (id: string, annotation: GalaxyAnnotation | null) => void;
  flush: () => Promise<void>;
  error: string | null;
  state: 'saved' | 'saving' | 'failed';
} {
  const waiting = useRef<{ id: string; annotation: GalaxyAnnotation | null; timer: number } | null>(
    null,
  );
  const chain = useRef(Promise.resolve());
  const [error, setError] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);

  const flush = useCallback(() => {
    const pending = waiting.current;
    if (!pending) return chain.current;
    waiting.current = null;
    clearTimeout(pending.timer);
    chain.current = chain.current.then(async () => {
      const body = pending.annotation && JSON.stringify(pending.annotation);
      try {
        await fetchOk(`/api/trace/annotation/${pending.id}`, {
          method: body ? 'PUT' : 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body,
          // Lets a write outlive the page; browsers refuse it for bodies over 64 KiB.
          keepalive: (body?.length ?? 0) < 60_000,
        });
        setError(null);
        if (!waiting.current) setWriting(false);
      } catch (err) {
        setError((err as Error).message);
      }
    });
    return chain.current;
  }, []);

  const save = useCallback(
    (id: string, annotation: GalaxyAnnotation | null) => {
      if (waiting.current) clearTimeout(waiting.current.timer);
      setWriting(true);
      waiting.current = { id, annotation, timer: window.setTimeout(() => void flush(), DELAY_MS) };
    },
    [flush],
  );

  useEffect(() => {
    const leave = (): void => void flush();
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, [flush]);

  return { save, flush, error, state: error ? 'failed' : writing ? 'saving' : 'saved' };
}
