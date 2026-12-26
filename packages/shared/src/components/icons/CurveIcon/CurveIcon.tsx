import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** An arm as a line. */
function CurveIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M3 19C4 11 9 6 17 5" />
      <g fill="currentColor" stroke="none">
        <circle cx="3" cy="19" r="1.8" />
        <circle cx="8" cy="9.4" r="1.8" />
        <circle cx="17" cy="5" r="1.8" />
      </g>
    </Icon>
  );
}

export default CurveIcon;
