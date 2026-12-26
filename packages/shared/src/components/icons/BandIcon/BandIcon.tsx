import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** A line with its width around it. */
function BandIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M2.5 16C4 8 9 3.5 17 2.5M8 21.5C9 15 13 10.5 21.5 9.5" />
      <path d="M5 19C6.5 11.5 11 7 19 6" strokeDasharray="2 3" />
    </Icon>
  );
}

export default BandIcon;
