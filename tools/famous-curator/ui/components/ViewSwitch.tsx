import { memo } from 'react';
import styles from './ViewSwitch.module.css';

/** The way between the curator's two views, in the same corner of both. */
export const ViewSwitch = memo(function ViewSwitch({ trace }: { trace: boolean }) {
  return (
    <nav className={styles.root} aria-label="View">
      {[false, true].map((isTrace) => (
        <a
          key={String(isTrace)}
          className={styles.link}
          href={isTrace ? '#trace' : '#'}
          data-active={isTrace === trace}
          aria-current={isTrace === trace ? 'page' : undefined}
        >
          {isTrace ? 'Trace' : 'Crop'}
        </a>
      ))}
    </nav>
  );
});
