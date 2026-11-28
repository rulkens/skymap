/**
 * ScaleBar — bottom-right distance legend. Presentational: the engine hands
 * over a formatted label and a pixel width; the bracket shape is CSS borders.
 * A host without the app's TimeBar places it with `className`.
 */

import type { ReactNode } from 'react';
import cx from 'classnames';
import type { ScaleInfo } from '../../@types/engine/ScaleInfo';
import styles from './ScaleBar.module.css';

type ScaleBarProps = {
  scale: ScaleInfo;
  className?: string;
};

export function ScaleBar({ scale, className }: ScaleBarProps): ReactNode {
  return (
    <div className={cx(styles.scaleBar, className)} aria-label="Scale reference">
      <span className={styles.scaleLabel}>{scale.label}</span>
      {/* Inline width: it changes every frame on zoom. */}
      <span className={styles.scaleLine} style={{ width: scale.widthPx + 'px' }} />
    </div>
  );
}
