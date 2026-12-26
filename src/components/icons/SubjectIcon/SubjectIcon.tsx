import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../packages/shared/src/components/Icon/Icon';

/** a target ring with a centre dot. */
function SubjectIcon({ size }: Pick<IconProps, 'size'>): ReactNode {
  return (
    <Icon size={size}>
      <g transform="translate(2 2)">
        <path d="M10 3.125a6.875 6.875 0 1 1 0 13.75a6.875 6.875 0 1 1 0 -13.75M10 8.75a1.25 1.25 0 1 1 0 2.5a1.25 1.25 0 1 1 0 -2.5" />
      </g>
    </Icon>
  );
}

export default SubjectIcon;
