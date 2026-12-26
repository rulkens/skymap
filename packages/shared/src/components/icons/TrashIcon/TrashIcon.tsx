import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** Delete. */
function TrashIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
    </Icon>
  );
}

export default TrashIcon;
