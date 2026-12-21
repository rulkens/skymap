import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { VolumeFieldDef } from './VolumeFieldDef';

/**
 * The multi-field scalar-volume raymarcher: a value. `drawVolumeFields` marches the resident
 * fields its caller hands it; the tunables are never set here, the draw reads them each frame
 * through `settingsOf`.
 */
export type VolumeFieldRenderer = Renderer<VolumeFieldDef>;
