import { useCallback, type ReactNode, memo } from 'react';
import { normaliseOutline } from '../../../../../src/utils/galaxy/structure/normaliseOutline';
import type { TraceEllipse } from '../../../../@types/galaxyStructure/TraceEllipse';
import type { ProposedShape } from '../../../@types/discFinder/ProposedShape';
import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { useDiscProposal } from '../../discFinder/hooks/useDiscProposal';
import {
  barReplaced,
  discAligned,
  discProposalUsed,
  strokeEnded,
} from '../../state/document/documentSlice';
import { discEditorOpened } from '../../state/view/viewSlice';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import TraceDiscSection from '../../trace/components/TraceDiscSection/TraceDiscSection';
import { useStableCallback } from '../../trace/hooks/useStableCallback';

export type TraceDiscSectionContainerProps = {
  /** Null on a dust map. */
  readonly proposal: ReturnType<typeof useDiscProposal> | null;
  readonly shapes: readonly ProposedShape[];
};

function TraceDiscSectionContainer({
  proposal,
  shapes,
}: TraceDiscSectionContainerProps): ReactNode {
  const dispatch = useTraceDispatch();
  const subject = useTraceSelector((s) => s.subject.subject);
  const aligns = subject?.kind === 'famous' && (subject.dust || subject.trace);
  const alignment = useTraceSelector((s) => s.document.history.now.alignment);
  const find = useStableCallback(() => proposal?.find());
  const dismiss = useStableCallback(() => proposal?.dismiss());
  const applyBar = useCallback(
    ({ a, b, angle }: TraceEllipse) =>
      void dispatch(barReplaced(normaliseOutline({ a, b, angle }))),
    [dispatch],
  );
  const applyDisc = useStableCallback(() => {
    if (proposal?.state.status !== 'done') return;
    dispatch(discProposalUsed(proposal.state.finding.disc));
    dispatch(strokeEnded());
  });
  const draw = useCallback(() => void dispatch(discEditorOpened()), [dispatch]);
  const align = useCallback((next: DiscAlignment) => void dispatch(discAligned(next)), [dispatch]);
  const endAlign = useCallback(() => void dispatch(strokeEnded()), [dispatch]);

  return (
    <TraceDiscSection
      proposal={proposal?.state ?? null}
      bar={shapes.find((shape) => shape.which === 'bar')?.ellipse ?? null}
      drawable={subject !== null && subject.photo.disc === null}
      alignment={aligns ? alignment : null}
      onFind={find}
      onDismiss={dismiss}
      onUseBar={applyBar}
      onUseDisc={applyDisc}
      onDraw={draw}
      onAlignment={align}
      onAlignmentEnd={endAlign}
    />
  );
}

export default memo(TraceDiscSectionContainer);
