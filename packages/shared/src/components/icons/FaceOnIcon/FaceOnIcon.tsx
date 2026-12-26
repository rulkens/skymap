import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** The disc turned to face the viewer. */
function FaceOnIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12c0-3 3-4 5-3M12 12c0 3-3 4-5 3" />
      <g fill="currentColor" stroke="none">
        <circle cx="12" cy="12" r="1.5" />
      </g>
    </Icon>
  );
}

export default FaceOnIcon;
