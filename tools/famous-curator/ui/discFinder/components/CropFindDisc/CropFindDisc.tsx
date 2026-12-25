import { useState } from 'react';
import type { RecipeDisk } from '../../../../plugin/recipe';
import type { useDiscProposal } from '../../hooks/useDiscProposal';
import { DiscProposalBar } from '../DiscProposalBar/DiscProposalBar';

type CropFindDiscProps = {
  proposal: ReturnType<typeof useDiscProposal>;
  disk: RecipeDisk | undefined;
  onDiskChange: (disk: RecipeDisk) => void;
  onClearDisk: () => void;
};

/**
 * "Find disc" of the crop view. Only the disc goes into the recipe here; the bar is
 * the trace view's. Nothing is saved until Commit.
 */
export function CropFindDisc({ proposal, disk, onDiskChange, onClearDisk }: CropFindDiscProps) {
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
        <button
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
        </button>
      )}
      {replaced && (
        <button
          type="button"
          onClick={() => {
            if (replaced.disk) onDiskChange(replaced.disk);
            else onClearDisk();
            setReplaced(null);
          }}
        >
          Restore previous disk
        </button>
      )}
    </DiscProposalBar>
  );
}
