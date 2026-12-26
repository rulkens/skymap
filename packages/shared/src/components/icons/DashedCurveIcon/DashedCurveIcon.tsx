import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** The automatic trace, drawn dashed. */
function DashedCurveIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M3 19C4 11 9 6 17 5" strokeDasharray="3 3.5" />
    </Icon>
  );
}

export default DashedCurveIcon;
