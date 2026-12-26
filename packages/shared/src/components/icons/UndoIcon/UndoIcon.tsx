/** UndoIcon: one step back; `redo` mirrors it. */

import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../Icon/Icon';

export type UndoIconProps = Pick<IconProps, 'size'> & {
  readonly redo?: boolean;
};

function UndoIcon({ size, redo = false }: UndoIconProps): ReactNode {
  return (
    <Icon size={size}>
      <g transform={redo ? 'matrix(-1 0 0 1 24 0)' : undefined}>
        <path d="M8.5 5 4 9.5 8.5 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-3" />
      </g>
    </Icon>
  );
}

export default UndoIcon;
