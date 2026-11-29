/** CellStatusContainer — store boundary for the cell scene's missing-data note; shown only while the cell scene is. */
import { memo, type ReactNode } from 'react';
import { useAppSelector } from '../../../store/hooks';
import CellStatus from '../../CellStatus/CellStatus';

export type CellStatusContainerProps = {
  /** The placement, owned by the layout that hosts it. */
  readonly className?: string;
};

function CellStatusContainer({ className }: CellStatusContainerProps): ReactNode {
  const scene = useAppSelector((s) => s.params.values.scene);
  const { status, error } = useAppSelector((s) => s.cell);
  if (scene !== 'cell') return null;
  return <CellStatus status={status} error={error} className={className} />;
}

export default memo(CellStatusContainer);
