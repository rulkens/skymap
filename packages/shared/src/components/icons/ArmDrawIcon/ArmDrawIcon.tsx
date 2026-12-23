import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** A new arm laid down point by point. */
function ArmDrawIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M3 20C4 13 8 9 13 8" />
      <g fill="currentColor" stroke="none">
        <circle cx="3" cy="20" r="1.8" />
        <circle cx="6.2" cy="12.3" r="1.8" />
        <circle cx="13" cy="8" r="1.8" />
      </g>
      <path d="M14 20l1-3.5 5.5-5.5 2.5 2.5-5.5 5.5Z" />
    </Icon>
  );
}

export default ArmDrawIcon;
