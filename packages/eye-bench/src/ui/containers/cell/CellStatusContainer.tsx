/** CellStatusContainer — store boundary for the missing-data note of the cell file the view shows. */
import { memo, type ReactNode } from 'react';
import { CELL_ASSETS } from '../../../../../../src/layers/retinalCells/chain/data/cellAssets.constant';
import { shownCellAsset } from '../../../params/utils/shownCellAsset';
import { useAppSelector } from '../../../store/hooks';
import CellStatus from '../../CellStatus/CellStatus';

export type CellStatusContainerProps = {
  /** The placement, owned by the layout that hosts it. */
  readonly className?: string;
};

function CellStatusContainer({ className }: CellStatusContainerProps): ReactNode {
  const id = useAppSelector((s) => shownCellAsset(s.params.values));
  const state = useAppSelector((s) => (id === null ? null : s.cell[id]));
  if (id === null || state === null) return null;
  return (
    <CellStatus
      status={state.status}
      error={state.error}
      bakeScript={CELL_ASSETS[id].bakeScript}
      className={className}
    />
  );
}

export default memo(CellStatusContainer);
