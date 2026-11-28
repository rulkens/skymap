/** GaugeIcon: a dial with its needle (the app's own, which the bench may not import). */
import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../../shared/src/components/Icon/Icon';

export type GaugeIconProps = Pick<IconProps, 'size'>;

function GaugeIcon({ size }: GaugeIconProps): ReactNode {
  return (
    <Icon size={size}>
      <path d="M5 18a8 8 0 1 1 14 0M12 14l3.5-4" />
    </Icon>
  );
}

export default GaugeIcon;
