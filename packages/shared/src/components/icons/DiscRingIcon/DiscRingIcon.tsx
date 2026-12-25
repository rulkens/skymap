import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** The outline of the disc. */
function DiscRingIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <ellipse
        cx="12"
        cy="12"
        rx="10"
        ry="6.5"
        transform="rotate(-20 12 12)"
        strokeDasharray="4 3"
      />
    </Icon>
  );
}

export default DiscRingIcon;
