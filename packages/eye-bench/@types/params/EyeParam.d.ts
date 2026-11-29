import type { ActionParam } from './ActionParam';
import type { ChoiceParam } from './ChoiceParam';
import type { ColourParam } from './ColourParam';
import type { SliderParam } from './SliderParam';
import type { ToggleParam } from './ToggleParam';
import type { ValueParam } from './ValueParam';

/** One row of the bench's parameter table: the panel, the link, the defaults and the store all read it. */
export type EyeParam =
  | SliderParam
  | ToggleParam
  | ChoiceParam
  | ValueParam
  | ActionParam
  | ColourParam;
