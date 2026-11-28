/** LayersIcon: three stacked sheets (the app's own, which the bench may not import). */
import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../../shared/src/components/Icon/Icon';

export type LayersIconProps = Pick<IconProps, 'size'>;

function LayersIcon({ size }: LayersIconProps): ReactNode {
  return (
    <Icon size={size}>
      <path d="M12 4 3.5 8.5 12 13l8.5-4.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5" />
    </Icon>
  );
}

export default LayersIcon;
