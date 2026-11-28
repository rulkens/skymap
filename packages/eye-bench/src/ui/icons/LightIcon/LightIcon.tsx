/** LightIcon: a sun, its disc and eight rays. */
import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../../shared/src/components/Icon/Icon';

export type LightIconProps = Pick<IconProps, 'size'>;

function LightIcon({ size }: LightIconProps): ReactNode {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </Icon>
  );
}

export default LightIcon;
