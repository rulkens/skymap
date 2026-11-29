import type { ParamBase } from './ParamBase';

/** An sRGB colour, held as `#RRGGBB` upper case; a link writes its hex without the `#`. It has no
 * row of its own: a toggle naming it in `colour` shows its swatch. */
export type ColourParam = ParamBase & {
  readonly kind: 'colour';
  readonly default: `#${string}`;
};
