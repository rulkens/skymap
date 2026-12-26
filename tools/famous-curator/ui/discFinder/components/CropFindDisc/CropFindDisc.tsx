import { useState, type ReactNode } from 'react';
import type { RecipeDisk } from '../../../../plugin/recipe';
import type { useDiscProposal } from '../../hooks/useDiscProposal';
import DiscProposalBar from '../DiscProposalBar/DiscProposalBar';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type CropFindDiscProps = {
  readonly proposal: ReturnType<typeof useDiscProposal>;
  readonly disk: RecipeDisk | undefined;
  readonly onDiskChange: (disk: RecipeDisk) => void;
  readonly onClearDisk: () => void;
};

/**
 * "Find disc" of the crop view. Only the disc goes into the recipe here; the bar is
 * the trace view's. Nothing is saved until Commit.
 */
function CropFindDisc({ proposal, disk, onDiskChange, onClearDisk }: CropFindDiscProps): ReactNode {
  // The disk an accept replaced; null when there is nothing to take back.
  const [replaced, setReplaced] = useState<{ disk: RecipeDisk | undefined } | null>(null);
  const finding = proposal.state.status === 'done' ? proposal.state.finding : null;
  return (
    <DiscProposalBar
      state={proposal.state}
      onFind={() => {
        setReplaced(null);
        proposal.find();
      }}
      onDismiss={proposal.dismiss}
    >
      {finding && (
        <Button
          type="button"
          onClick={() => {
            const { centerPx, radiusPx, paDeg, axisRatio } = finding.disc;
            setReplaced({ disk });
            onDiskChange({
              ...disk,
              centerPx: [centerPx[0], centerPx[1]],
              radiusPx,
              paDeg,
              axisRatio,
              deproject: disk?.deproject ?? false,
            });
            proposal.dismiss();
          }}
        >
          Use disc
        </Button>
      )}
      {replaced && (
        <Button
          type="button"
          onClick={() => {
            if (replaced.disk) onDiskChange(replaced.disk);
            else onClearDisk();
            setReplaced(null);
          }}
        >
          Restore previous disk
        </Button>
      )}
    </DiscProposalBar>
  );
}

export default CropFindDisc;
