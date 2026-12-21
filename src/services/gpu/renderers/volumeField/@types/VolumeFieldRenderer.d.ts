import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { VolumeFieldDef } from './VolumeFieldDef';

/**
 * The multi-field scalar-volume raymarcher: a value. Cubes go in through `uploadVolumeField`,
 * detail regions through `attachVolumeRegion`, and `drawVolumeFields` marches them; the tunables
 * are never set here, the draw reads them each frame through `settingsOf`.
 */
export type VolumeFieldRenderer = Renderer<VolumeFieldDef>;
