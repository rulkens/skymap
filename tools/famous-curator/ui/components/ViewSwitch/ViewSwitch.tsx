import { memo } from 'react';
import styles from './ViewSwitch.module.css';

/** The way between the curator's two views, in the same corner of both. */
export const ViewSwitch = memo(function ViewSwitch(props: { trace: boolean; held?: boolean }) {
  const { trace, held } = props;
  return (
    <nav className={styles.root} aria-label="View">
      {[false, true].map((isTrace) => (
        <a
          key={String(isTrace)}
          className={styles.link}
          href={isTrace ? '#trace' : '#'}
          data-active={isTrace === trace}
          aria-current={isTrace === trace ? 'page' : undefined}
          aria-disabled={(held && isTrace !== trace) || undefined}
          title={held && isTrace !== trace ? 'Work here is not saved yet' : undefined}
          onClick={held ? (e) => e.preventDefault() : undefined}
        >
          {isTrace ? 'Trace' : 'Crop'}
        </a>
      ))}
    </nav>
  );
});
