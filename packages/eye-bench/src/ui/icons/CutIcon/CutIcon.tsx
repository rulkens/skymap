/** CutIcon: a globe with a plane through it. */
import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../../shared/src/components/Icon/Icon';

export type CutIconProps = Pick<IconProps, 'size'>;

function CutIcon({ size }: CutIconProps): ReactNode {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2.5v19" />
    </Icon>
  );
}

export default CutIcon;
