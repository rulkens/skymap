/** CameraIcon: a camera body with its lens. */
import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../../shared/src/components/Icon/Icon';

export type CameraIconProps = Pick<IconProps, 'size'>;

function CameraIcon({ size }: CameraIconProps): ReactNode {
  return (
    <Icon size={size}>
      <path d="M3 8h4l1.5-2.5h7L17 8h4v11H3Z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </Icon>
  );
}

export default CameraIcon;
