import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** A second panel beside the first. */
function SplitPaneIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M4 5h16v14H4ZM12 5v14" />
    </Icon>
  );
}

export default SplitPaneIcon;
