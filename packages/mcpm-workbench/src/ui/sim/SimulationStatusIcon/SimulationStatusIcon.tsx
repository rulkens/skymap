/**
 * SimulationStatusIcon — the Simulation section's icon as a status cue: its arrow
 * turns while the sim runs and its colour follows the frame-rate zone. Paused, it
 * takes the section's own (dimmed) colour. While the frozen deposit warms up, an
 * hourglass takes the glyph's place: the sim is standing still, not running.
 */
import type { ReactNode } from 'react';
import type { FrameRateZone } from '../../../../@types/sim/FrameRateZone';
import HourglassIcon from '../../../../../../src/components/icons/HourglassIcon/HourglassIcon';
import LoopPlayIcon from '../../../../../../src/components/icons/LoopPlayIcon/LoopPlayIcon';
import styles from './SimulationStatusIcon.module.css';

export type SimulationStatusIconProps = {
  readonly size: number;
  readonly running: boolean;
  readonly zone: FrameRateZone;
  readonly warmingUp: boolean;
};

function SimulationStatusIcon({
  size,
  running,
  zone,
  warmingUp,
}: SimulationStatusIconProps): ReactNode {
  return (
    <span
      className={styles.root}
      data-zone={zone}
      data-running={(running && !warmingUp) || undefined}
      data-warming-up={warmingUp || undefined}
    >
      {warmingUp ? (
        <HourglassIcon size={size} glassClassName={styles.glass} />
      ) : (
        <LoopPlayIcon size={size} loopClassName={styles.loop} />
      )}
    </span>
  );
}

export default SimulationStatusIcon;
