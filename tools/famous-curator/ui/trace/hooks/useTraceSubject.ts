import { useEffect, useState } from 'react';
import type { TraceImages } from '../../../@types/trace/TraceImages';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';
import { fetchOk } from '../utils/fetchOk';
import { loadTraceImages } from '../utils/loadTraceImages';

/** The subject and its pixels; both null while loading, so stale ones never draw. */
export function useTraceSubject(id: string | null): {
  loaded: { subject: TraceSubject; images: TraceImages } | null;
  error: string | null;
} {
  const [state, setState] = useState<ReturnType<typeof useTraceSubject>>({
    loaded: null,
    error: null,
  });
  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    setState({ loaded: null, error: null });
    if (!id) return;
    void (async () => {
      const subject = (await (await fetchOk(`/api/trace/subjects/${id}`)).json()) as TraceSubject;
      const images = await loadTraceImages(subject);
      url = images.photoUrl;
      if (!cancelled) setState({ loaded: { subject, images }, error: null });
    })().catch((err: Error) => {
      if (!cancelled) setState({ loaded: null, error: err.message });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return state.loaded && state.loaded.subject.id !== id ? { loaded: null, error: null } : state;
}
