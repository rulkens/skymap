import { useEffect, useRef, type ReactNode } from 'react';
import { TRACE_KEY_HELP } from '../../data/traceKeyHelp';
import styles from './TraceKeyHelp.module.css';

/** The key list behind "?". A native popover, so a click elsewhere closes it. */
function TraceKeyHelp(): ReactNode {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Capture, so Escape closes the list and keeps the selection behind it.
    const onKey = (e: KeyboardEvent): void => {
      const open = list.current?.matches(':popover-open');
      if (e.key !== '?' && !(e.key === 'Escape' && open)) return;
      list.current?.togglePopover();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <>
      <button popoverTarget="trace-keys" aria-label="Keys" title="Keys (?)">
        ?
      </button>
      <div ref={list} id="trace-keys" popover="auto" className={styles.root}>
        <ul>
          {TRACE_KEY_HELP.map(([key, what]) => (
            <li key={key}>
              <kbd>{key}</kbd>
              {what}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export default TraceKeyHelp;
