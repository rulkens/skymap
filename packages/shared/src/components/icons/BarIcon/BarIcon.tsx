import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** The elongated ellipse of a bar. */
function BarIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-35 12 12)" />
    </Icon>
  );
}

export default BarIcon;
