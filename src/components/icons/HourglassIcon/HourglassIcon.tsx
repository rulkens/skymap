/** HourglassIcon: two bulbs meeting at a neck, a wait in progress. */

import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../packages/shared/src/components/Icon/Icon';

type HourglassIconProps = Pick<IconProps, 'size'> & {
  /** On the whole glass, so it can turn over while the status icon animates it. */
  readonly glassClassName?: string;
};

function HourglassIcon({ size, glassClassName }: HourglassIconProps): ReactNode {
  return (
    <Icon size={size}>
      <path
        className={glassClassName}
        d="M6 3.5h12M6 20.5h12M7 3.5c0 5 3 6 5 8.5-2 2.5-5 3.5-5 8.5M17 3.5c0 5-3 6-5 8.5 2 2.5 5 3.5 5 8.5"
      />
    </Icon>
  );
}

export default HourglassIcon;
