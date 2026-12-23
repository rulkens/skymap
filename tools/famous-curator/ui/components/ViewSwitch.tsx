import { memo } from 'react';

/** The way between the curator's two views, in the same corner of both. */
export const ViewSwitch = memo(function ViewSwitch({ trace }: { trace: boolean }) {
  return (
    <nav className="curator-mode-toggle curator-view-switch" aria-label="View">
      {[false, true].map((isTrace) => (
        <a
          key={String(isTrace)}
          className="curator-mode-toggle__btn"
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
