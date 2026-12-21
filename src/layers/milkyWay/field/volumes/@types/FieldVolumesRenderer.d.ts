import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { FieldVolumesDef } from './FieldVolumesDef';

/**
 * The field's baked volumes: a value of the bake specs and two keyed sets, the noise textures and
 * the star grain. The noise is filled by `bakeFieldNoiseVolumes`, the grain by the `bake:starGrain`
 * stage row; both freed by `releaseFieldVolumes`. "Baked" is every texture resident.
 */
export type FieldVolumesRenderer = Renderer<FieldVolumesDef>;
