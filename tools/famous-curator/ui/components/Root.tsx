import { useEffect, useState } from 'react';
import { App } from '../App';
import { TraceApp } from '../trace/components/TraceApp';

const isTrace = (): boolean => location.hash.startsWith('#trace');

/** Which of the curator's two views the address asks for: `#trace` is the structure view. */
export function Root() {
  const [trace, setTrace] = useState(isTrace);
  useEffect(() => {
    const onHash = (): void => setTrace(isTrace());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return trace ? <TraceApp /> : <App />;
}
