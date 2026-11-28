import type { ReactNode } from 'react';
import type { IconProps } from '../../../shared/src/components/Icon/Icon';
import type { ParamSection } from './ParamSection';

/** One panel section, in stacking order: its name and the icon its header shows. */
export type ParamSectionRow = {
  readonly name: ParamSection;
  readonly icon: (props: Pick<IconProps, 'size'>) => ReactNode;
  /** Starts folded until the person opens it; sections start open otherwise. */
  readonly folded?: true;
};
