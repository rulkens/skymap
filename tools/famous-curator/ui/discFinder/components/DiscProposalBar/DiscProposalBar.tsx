import type { ReactNode } from 'react';
import type { DiscProposalState } from '../../../../@types/discFinder/DiscProposalState';
import { BAR_PROPOSAL_MIN } from '../../discFinder.constants';
import styles from './DiscProposalBar.module.css';
import { radToDeg } from '../../../../../../src/utils/math/radToDeg';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type DiscProposalBarProps = {
  readonly state: DiscProposalState;
  readonly onFind: () => void;
  readonly onDismiss: () => void;
  /** The view's accept and take-back buttons. */
  readonly children?: ReactNode;
};

function DiscProposalBar({ state, onFind, onDismiss, children }: DiscProposalBarProps): ReactNode {
  const percent = (share: number): string => `${Math.round(share * 100)}%`;
  return (
    <div className={styles.root}>
      <Button type="button" disabled={state.status === 'finding'} onClick={onFind}>
        Find disc
      </Button>
      {state.status === 'finding' && <span role="status">Measuring the photo…</span>}
      {state.status === 'error' && (
        <span role="alert">This photo could not be measured. Draw the disc by hand.</span>
      )}
      {state.status === 'done' && (
        <>
          <span role="status" className={styles.found}>
            Proposed (dashed):{' '}
            {state.finding.type === 'unsure'
              ? 'elliptical or lenticular'
              : `${state.finding.type} ${percent(state.finding.typeConfidence)}`}
            , inclination {Math.round(radToDeg(state.finding.inclination))}°,{' '}
            {state.finding.bar && state.finding.barConfidence >= BAR_PROPOSAL_MIN
              ? `bar ${percent(state.finding.barConfidence)}`
              : 'no bar'}
          </span>
          <Button type="button" onClick={onDismiss}>
            Dismiss
          </Button>
        </>
      )}
      {children}
    </div>
  );
}

export default DiscProposalBar;
