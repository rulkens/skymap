import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

/** The pointer that picks curves and points. */
function SelectIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <path d="M6 3.5 18.5 13H13l3 6.5-2.8 1.2-2.9-6.5L6 18Z" />
    </Icon>
  );
}

export default SelectIcon;
