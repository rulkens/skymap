import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** Two curve ends meeting. */
function ArmJoinIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M3 20c0-4 2-7 5-9M20 4c-4 0-7 2-9 5" />
      <circle cx="9.6" cy="10.2" r="2.2" />
      <path d="M15 15l-3-3m0 0h2.8M12 12v2.8" />
    </Icon>
  );
}

export default ArmJoinIcon;
