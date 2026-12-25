import type { ReactNode } from 'react';
import { ALPHA_SLIDER_FIELDS } from '../../data/alphaSliderFields.constant';
import { STARNET_SLIDER_FIELDS } from '../../data/starnetSliderFields.constant';
import type { StarnetParams, AlphaParams, DirtyFlags } from '../../state';
import Slider from '../../../../../packages/shared/src/components/common/Slider/Slider';
import styles from './ParamSliders.module.css';
import { SNAP_STRIDES } from './data/snapStrides.constant';
import type { CommitPhase } from '../../../@types/crop/CommitPhase';
import Button from '../../../../../packages/shared/src/components/common/Button/Button';

function commitLabel(phase: CommitPhase): string {
  switch (phase) {
    case 'processing':
      return 'Processing…';
    case 'exporting':
      return 'Exporting…';
    case 'building':
      return 'Rebuilding famous.bin…';
    case 'idle':
      return 'Commit';
  }
}

function snapStride(v: number): number {
  // Explicit `number` annotation avoids the const-tuple literal union narrowing
  // `best` to `16` on init, which TypeScript would reject when we later assign
  // other elements of the tuple (each a distinct literal type).
  let best: number = SNAP_STRIDES[0]!;
  let bestDist = Math.abs(v - best);
  for (const s of SNAP_STRIDES) {
    const d = Math.abs(v - s);
    if (d < bestDist) {
      best = s;
      bestDist = d;
    }
  }
  return best;
}

export type ParamSlidersProps = {
  readonly starnet: StarnetParams;
  readonly alpha: AlphaParams;
  readonly dirty: DirtyFlags;
  /** True when the maintainer has filled in the required metadata + a source is loaded. */
  readonly canCommit: boolean;
  /** Current step of an in-flight Commit, or 'idle' when nothing is running. */
  readonly commitPhase: CommitPhase;
  readonly onStarnet: (p: StarnetParams) => void;
  readonly onAlpha: (p: AlphaParams) => void;
  readonly onCommit: () => void;
};

/**
 * The StarNet and alpha sliders and the Commit button, whose label tracks the step running.
 *
 * @note Two groups because the round trips differ: /api/process takes about 30 s, alpha-only
 * about 1 s.
 */
function ParamSliders(props: ParamSlidersProps): ReactNode {
  // Process is dirty if the crop or starnet params have changed since the
  // last server round-trip.  Alpha-only dirtiness doesn't block Export
  // (alpha re-runs at export time), but it does mean the preview is stale.
  const processDirty = props.dirty.crop || props.dirty.starnet;

  return (
    <section className={styles.root}>
      <fieldset className={styles.section}>
        <legend>StarNet</legend>
        {STARNET_SLIDER_FIELDS.map(({ key, ...range }) => (
          <Slider
            key={key}
            {...range}
            value={props.starnet[key]}
            onChange={(v) => props.onStarnet({ ...props.starnet, [key]: snapStride(v) })}
          />
        ))}
        <label className={styles.check}>
          <input
            aria-label="upsample"
            type="checkbox"
            checked={props.starnet.upsample}
            onChange={(e) => props.onStarnet({ ...props.starnet, upsample: e.target.checked })}
          />
          upsample
        </label>
      </fieldset>
      <fieldset className={styles.section}>
        <legend>Alpha</legend>
        {ALPHA_SLIDER_FIELDS.map(({ key, ...range }) => (
          <Slider
            key={key}
            {...range}
            value={props.alpha[key]}
            onChange={(v) => props.onAlpha({ ...props.alpha, [key]: v })}
          />
        ))}
      </fieldset>
      <div className={styles.actions}>
        {/* data-dirty drives the orange-dot affordance in the stylesheet.
            Always "true" or "false" (never omitted) so CSS
            [data-dirty="true"] selectors work unconditionally. */}
        <Button
          variant="primary"
          onClick={props.onCommit}
          data-dirty={String(processDirty)}
          disabled={!props.canCommit || props.commitPhase !== 'idle'}
        >
          {props.commitPhase !== 'idle' ? (
            <span className={styles.spinner} aria-hidden="true" />
          ) : null}
          {commitLabel(props.commitPhase)}
        </Button>
      </div>
    </section>
  );
}

export default ParamSliders;
