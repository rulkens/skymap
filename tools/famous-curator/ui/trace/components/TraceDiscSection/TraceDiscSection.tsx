import { memo } from 'react';
import type { TraceEllipse } from '../../../../../@types/galaxyStructure/TraceEllipse';
import type { DiscProposalState } from '../../../../@types/discFinder/DiscProposalState';
import type { DiscAlignment } from '../../../../@types/trace/DiscAlignment';
import { SliderRow } from '../../../components/SliderRow/SliderRow';
import { DISC_ALIGNMENT_SLIDER_FIELDS } from '../../data/discAlignmentSliderFields';
import { DiscProposalBar } from '../../../discFinder/components/DiscProposalBar/DiscProposalBar';
import styles from './TraceDiscSection.module.css';

type TraceDiscSectionProps = {
  /** Null on a dust map, which has no disc to find in it. */
  proposal: DiscProposalState | null;
  /** The bar the finder proposes, if any. */
  bar: TraceEllipse | null;
  /** The recipe has no disk, so the disc is the owner's. */
  drawable: boolean;
  /** Null when the trace and the photo share one frame by construction. */
  alignment: DiscAlignment | null;
  onFind: () => void;
  onDismiss: () => void;
  onUseBar: (bar: TraceEllipse) => void;
  onUseDisc: () => void;
  onDraw: () => void;
  onAlignment: (alignment: DiscAlignment) => void;
  onAlignmentEnd: () => void;
};

export const TraceDiscSection = memo(function TraceDiscSection(props: TraceDiscSectionProps) {
  const { proposal, alignment, drawable, bar } = props;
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
          {bar && (
            <button type="button" onClick={() => props.onUseBar(bar)}>
              Use bar
            </button>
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
