import { memo } from 'react';
import type { ProposedShape } from '../../../@types/discFinder/ProposedShape';
import type { DiscProposalState } from '../../../@types/discFinder/DiscProposalState';
import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import { SliderRow } from '../../components/SliderRow';
import { DISC_ALIGNMENT_SLIDER_FIELDS } from '../data/discAlignmentSliderFields';
import { DiscProposalBar } from '../../discFinder/components/DiscProposalBar';
import styles from './TraceDiscSection.module.css';

type TraceDiscSectionProps = {
  /** Null on a dust map, which has no disc to find in it. */
  proposal: DiscProposalState | null;
  shapes: readonly ProposedShape[];
  /** The recipe has no disk, so the disc is the owner's. */
  drawable: boolean;
  /** Null when the trace and the photo share one frame by construction. */
  alignment: DiscAlignment | null;
  onFind: () => void;
  onDismiss: () => void;
  onUse: (shape: ProposedShape) => void;
  onUseDisc: () => void;
  onDraw: () => void;
  onAlignment: (alignment: DiscAlignment) => void;
  onAlignmentEnd: () => void;
};

export const TraceDiscSection = memo(function TraceDiscSection(props: TraceDiscSectionProps) {
  const { proposal, alignment, drawable } = props;
  if (!proposal && !drawable && !alignment) return null;
  return (
    <fieldset className={styles.root}>
      <legend>Disc</legend>
      {drawable && (
        <button title="key y" onClick={props.onDraw}>
          Draw disc
        </button>
      )}
      {proposal && (
        <DiscProposalBar state={proposal} onFind={props.onFind} onDismiss={props.onDismiss}>
          {proposal.status === 'done' && drawable && (
            <button type="button" onClick={props.onUseDisc}>
              Use disc
            </button>
          )}
          {props.shapes.map((shape) =>
            shape.which === 'disc' ? null : (
              <button key={shape.which} type="button" onClick={() => props.onUse(shape)}>
                Use {shape.which}
              </button>
            ),
          )}
        </DiscProposalBar>
      )}
      {alignment &&
        DISC_ALIGNMENT_SLIDER_FIELDS.map(({ key, format, ...range }) => (
          <SliderRow
            key={key}
            {...range}
            readout={format(alignment[key])}
            value={alignment[key]}
            onChange={(e) => props.onAlignment({ ...alignment, [key]: Number(e.target.value) })}
            onPointerUp={props.onAlignmentEnd}
          />
        ))}
    </fieldset>
  );
});
