/** ScaleBarContainer — store boundary for the app's scale bar; hidden by `ui=0` and until a frame is drawn. */
import { memo, type ReactNode } from 'react';
import { ScaleBar } from '../../../../../../src/components/ScaleBar/ScaleBar';
import { useAppSelector } from '../../../store/hooks';

export type ScaleBarContainerProps = {
  /** The placement, owned by the layout that hosts it. */
  readonly className?: string;
};

function ScaleBarContainer({ className }: ScaleBarContainerProps): ReactNode {
  const scale = useAppSelector((s) => s.scale);
  const ui = useAppSelector((s) => s.params.values.ui);
  if (ui !== true || scale === null) return null;
  return <ScaleBar scale={scale} className={className} />;
}

export default memo(ScaleBarContainer);
