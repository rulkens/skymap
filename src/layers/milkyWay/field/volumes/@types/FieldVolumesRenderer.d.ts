import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { FieldVolumesDef } from './FieldVolumesDef';

/**
 * The field's baked noise volumes: a value of three bake specs and a keyed texture set. Filled by
 * `bakeFieldNoiseVolumes`, freed by `releaseFieldVolumes`; "baked" is the three keys being resident.
 */
export type FieldVolumesRenderer = Renderer<FieldVolumesDef>;
