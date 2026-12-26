/** ProgressIcon: how far a piece of work is: untouched, started, done. */

import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

export type ProgressIconProps = Pick<IconProps, 'size'> & {
  readonly state: 'new' | 'started' | 'done';
};

function ProgressIcon({ size, state }: ProgressIconProps): ReactNode {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="8" />
      {state === 'started' && (
        <g fill="currentColor" stroke="none">
          <path d="M12 4a8 8 0 0 1 0 16Z" />
        </g>
      )}
      {state === 'done' && <path d="M8 12.5l3 3 5-6" />}
    </Icon>
  );
}

export default ProgressIcon;
