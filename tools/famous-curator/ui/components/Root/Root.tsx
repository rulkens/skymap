import { useEffect, useState, type ReactNode } from 'react';
import App from '../../App/App';
import TraceApp from '../../trace/components/TraceApp/TraceApp';

const isTrace = (): boolean => location.hash.startsWith('#trace');

/**
 * Which of the curator's two views the address asks for: `#trace` is the structure view. The crop
 * view stays mounted once opened, hidden: its uncommitted work lives only in it.
 */
function Root(): ReactNode {
  const [trace, setTrace] = useState(isTrace);
  const [cropOpened, setCropOpened] = useState(() => !isTrace());
  useEffect(() => {
    const onHash = (): void => {
      setTrace(isTrace());
      if (!isTrace()) setCropOpened(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return (
    <>
      {cropOpened && (
        <div style={{ display: trace ? 'none' : 'contents' }}>
          <App />
        </div>
      )}
      {trace && <TraceApp />}
    </>
  );
}

export default Root;
