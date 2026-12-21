import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { GalaxyFieldDef } from './GalaxyFieldDef';

/** The analytic field's draw, made once. */
export type GalaxyFieldRenderer = Renderer<GalaxyFieldDef>;
