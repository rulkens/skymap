/**
 * Hud — top-left title block + live telemetry badges.
 *
 * Purely presentational. `perf`/`stars`/`dust` are engine telemetry `App`
 * samples off `Viewport`'s callbacks and keeps in local `useState` — routing
 * them through the store would mean a Redux dispatch twice a second for
 * values nothing outside this pill reads.
 *
 * The badge leads with milliseconds, fps second: frame time moves linearly
 * with the work a change adds or removes, so it's the one to compare
 * between variants; fps is the same measurement through a reciprocal.
 */
import type { ReactNode } from 'react';
import cx from 'classnames';
import type { FieldCacheStatus } from '../../../../../src/layers/milkyWay/field/cache/@types/FieldCacheStatus';
import type { PerfReport } from '../../../@types/engine/PerfReport';
import PassTimings from '../PassTimings/PassTimings';
import styles from './Hud.module.css';

export type HudProps = {
  readonly perf: PerfReport;
  readonly stars: number;
  readonly dust: number;
  /** The field's direction cache; null until the engine's first report. */
  readonly fieldCache: FieldCacheStatus | null;
};

const FRAME_MS_GOOD_THRESHOLD = 1000 / 55; // matches the spike's fps-good threshold (55 fps), in ms

function formatCount(n: number): string {
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);
}

function formatFieldCache({ phase, built, steps, bytes }: FieldCacheStatus): string {
  if (phase === 'building') return `cache building ${built}/${steps}`;
  if (phase === 'ready') return `cache ready · ${Math.round(bytes / 1e6)} MB`;
  return `cache ${phase}`;
}

function Hud({ perf, stars, dust, fieldCache }: HudProps): ReactNode {
  // A zero frameMs means the median has no samples yet (first half-second);
  // treat that as good rather than flashing the warn colour on boot.
  const frameGood = perf.frameMs === 0 || perf.frameMs <= FRAME_MS_GOOD_THRESHOLD;
  return (
    <div className={styles.root}>
      <div className={styles.eyebrow}>SKYMAP · WEBGPU</div>
      <div className={styles.title}>Galaxy Explorer</div>
      <div className={styles.badges}>
        <span className={cx(styles.fpsPill, frameGood ? styles.fpsGood : styles.fpsWarn)}>
          {perf.frameMs.toFixed(2)} ms · {Math.round(perf.fps)} fps
        </span>
        <span className={styles.badge}>{formatCount(stars)} stars</span>
        <span className={styles.badge}>{formatCount(dust)} dust</span>
        {fieldCache && (
          <span className={cx(styles.badge, fieldCache.phase === 'ready' && styles.badgeLive)}>
            {formatFieldCache(fieldCache)}
          </span>
        )}
      </div>
      <PassTimings passes={perf.passes} enabled={perf.timingEnabled} />
    </div>
  );
}

export default Hud;
