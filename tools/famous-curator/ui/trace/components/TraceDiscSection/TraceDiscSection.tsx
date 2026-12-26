import { memo, type ReactNode } from 'react';
import type { TraceEllipse } from '../../../../../@types/galaxyStructure/TraceEllipse';
import type { DiscProposalState } from '../../../../@types/discFinder/DiscProposalState';
import type { DiscAlignment } from '../../../../@types/trace/DiscAlignment';
import Slider from '../../../../../../packages/shared/src/components/common/Slider/Slider';
import { DISC_ALIGNMENT_SLIDER_FIELDS } from '../../data/discAlignmentSliderFields.constant';
import DiscProposalBar from '../../../discFinder/components/DiscProposalBar/DiscProposalBar';
import styles from './TraceDiscSection.module.css';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type TraceDiscSectionProps = {
  /** Null on a dust map, which has no disc to find in it. */
  readonly proposal: DiscProposalState | null;
  /** The bar the finder proposes, if any. */
  readonly bar: TraceEllipse | null;
  /** The recipe has no disk, so the disc is the owner's. */
  readonly drawable: boolean;
  /** Null when the trace and the photo share one frame by construction. */
  readonly alignment: DiscAlignment | null;
  readonly onFind: () => void;
  readonly onDismiss: () => void;
  readonly onUseBar: (bar: TraceEllipse) => void;
  readonly onUseDisc: () => void;
  readonly onDraw: () => void;
  readonly onAlignment: (alignment: DiscAlignment) => void;
  readonly onAlignmentEnd: () => void;
};

function TraceDiscSection(props: TraceDiscSectionProps): ReactNode {
  const { proposal, alignment, drawable, bar } = props;
  if (!proposal && !drawable && !alignment) return null;
  return (
    <fieldset className={styles.root}>
      <legend>Disc</legend>
      {drawable && (
        <Button title="key y" onClick={props.onDraw}>
          Draw disc
        </Button>
      )}
      {proposal && (
        <DiscProposalBar state={proposal} onFind={props.onFind} onDismiss={props.onDismiss}>
          {proposal.status === 'done' && drawable && (
            <Button type="button" onClick={props.onUseDisc}>
              Use disc
            </Button>
          )}
          {bar && (
            <Button type="button" onClick={() => props.onUseBar(bar)}>
              Use bar
            </Button>
          )}
        </DiscProposalBar>
      )}
      {alignment &&
        DISC_ALIGNMENT_SLIDER_FIELDS.map(({ key, title, ...range }) => (
          // Releasing the pointer ends the undo step.
          <div key={key} title={title} onPointerUp={props.onAlignmentEnd}>
            <Slider
              {...range}
              value={alignment[key]}
              onChange={(v) => props.onAlignment({ ...alignment, [key]: v })}
            />
          </div>
        ))}
    </fieldset>
  );
}

export default memo(TraceDiscSection);
