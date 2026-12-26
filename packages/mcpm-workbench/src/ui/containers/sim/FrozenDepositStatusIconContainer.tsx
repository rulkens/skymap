/**
 * FrozenDepositStatusIconContainer — store boundary for the Frozen deposit subsection's
 * status icon: the step mode alone, so it re-renders only when the mode changes.
 */
import { memo, type ReactNode } from 'react';
import { selectSimStepMode } from '../../../state/sim/selectSimStepMode';
import { useAppSelector } from '../../../store/hooks';
import FrozenDepositStatusIcon from '../../sim/FrozenDepositStatusIcon/FrozenDepositStatusIcon';

export type FrozenDepositStatusIconContainerProps = {
  readonly size: number;
};

function FrozenDepositStatusIconContainer({
  size,
}: FrozenDepositStatusIconContainerProps): ReactNode {
  const mode = useAppSelector(selectSimStepMode);
  return <FrozenDepositStatusIcon size={size} mode={mode} />;
}

export default memo(FrozenDepositStatusIconContainer);
