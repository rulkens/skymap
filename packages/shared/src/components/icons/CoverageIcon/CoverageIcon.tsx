import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** The part of the disc a map covers. */
function CoverageIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v9h9M13.5 9l4-4M16 11.5l4-4" />
    </Icon>
  );
}

export default CoverageIcon;
