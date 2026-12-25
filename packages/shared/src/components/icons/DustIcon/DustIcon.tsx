import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** A dust cloud. */
function DustIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M6.5 18.5a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 16.6 9a4.8 4.8 0 0 1 .9 9.5Z" />
      <g fill="currentColor" stroke="none">
        <circle cx="9" cy="15" r="1" />
        <circle cx="12.5" cy="12.5" r="1" />
        <circle cx="15.5" cy="15" r="1" />
      </g>
    </Icon>
  );
}

export default DustIcon;
