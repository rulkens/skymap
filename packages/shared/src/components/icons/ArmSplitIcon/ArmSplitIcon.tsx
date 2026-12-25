import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** A curve cut in two. */
function ArmSplitIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M3 21c0-4 1.2-6.8 3.5-8.7M15.5 6.3C17.2 5.6 19 5.2 21 5" />
      <path d="M8 6l6 10" strokeDasharray="2 2.5" />
      <g fill="currentColor" stroke="none">
        <circle cx="6.5" cy="12.3" r="1.8" />
        <circle cx="15.5" cy="6.3" r="1.8" />
      </g>
    </Icon>
  );
}

export default ArmSplitIcon;
