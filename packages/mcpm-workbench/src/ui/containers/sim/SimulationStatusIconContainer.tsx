/**
 * SimulationStatusIconContainer — store boundary for the Simulation section's status
 * icon. It re-renders only when the zone, the run state or the warm-up changes, never per sample.
 */
import { memo, type ReactNode } from 'react';
import { selectSimStepMode } from '../../../state/sim/selectSimStepMode';
import { selectSimRunning } from '../../../state/sim/selectSimRunning';
import { useAppSelector } from '../../../store/hooks';
import SimulationStatusIcon from '../../sim/SimulationStatusIcon/SimulationStatusIcon';
import { useFrameRateZone } from './useFrameRateZone';

export type SimulationStatusIconContainerProps = {
  readonly size: number;
};

function SimulationStatusIconContainer({ size }: SimulationStatusIconContainerProps): ReactNode {
  const running = useAppSelector(selectSimRunning);
  const zone = useFrameRateZone();
  const warmingUp = useAppSelector(selectSimStepMode) === 'warmingUp';
  return <SimulationStatusIcon size={size} running={running} zone={zone} warmingUp={warmingUp} />;
}

export default memo(SimulationStatusIconContainer);
