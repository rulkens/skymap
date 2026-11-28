/** ResetIcon: an arrow turning back on itself, anticlockwise, on the shared Icon frame. */
import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../../shared/src/components/Icon/Icon';

export type ResetIconProps = Pick<IconProps, 'size'>;

function ResetIcon({ size }: ResetIconProps): ReactNode {
  return (
    <Icon size={size}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
      <path d="M4.5 4.5v4h4" />
    </Icon>
  );
}

export default ResetIcon;
