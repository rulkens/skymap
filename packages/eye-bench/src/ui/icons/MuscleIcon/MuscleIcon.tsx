/** MuscleIcon: a spindle-shaped belly with a tendon at each end, its fibre running between them. */
import type { ReactNode } from 'react';
import Icon, { type IconProps } from '../../../../../shared/src/components/Icon/Icon';

export type MuscleIconProps = Pick<IconProps, 'size'>;

function MuscleIcon({ size }: MuscleIconProps): ReactNode {
  return (
    <Icon size={size}>
      <path d="M6 18C6 11 11 6 18 6c0 7-5 12-12 12Z" />
      <path d="M3 21l3-3M18 6l3-3M8.5 15.5l7-7" />
    </Icon>
  );
}

export default MuscleIcon;
