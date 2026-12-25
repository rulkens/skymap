import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** The round glow of a bulge. */
function BulgeIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="4" />
      <g fill="currentColor" stroke="none">
        <circle cx="12" cy="12" r="2" />
      </g>
      <circle cx="12" cy="12" r="8.5" strokeDasharray="1.5 3.5" />
    </Icon>
  );
}

export default BulgeIcon;
