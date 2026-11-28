import type { EyeTissue } from '../../@types/cutFace/EyeTissue';
import { EYE_PLAIN_LOOKS } from '../eyePlainLooks.constants';

/**
 * EYE_TISSUES — the tissue map's id table (index = id), with the flat look of each tissue's cut face
 * (shaders/eye/cutFaceFragment.wesl). Solid tissues reuse the looks of the meshes that bound them, so
 * a face meets its mesh edge in one colour; the choroid shows with the retina it lines.
 */
export const EYE_TISSUES = [
  { key: 'outside', albedo: null, subLayer: null },
  { key: 'cornea', albedo: [0.5, 0.56, 0.6], subLayer: 'eyeball' },
  { key: 'sclera', albedo: [0.72, 0.68, 0.62], subLayer: 'eyeball' },
  { key: 'choroid', albedo: [0.12, 0.05, 0.03], subLayer: 'retina' },
  { key: 'retina', albedo: EYE_PLAIN_LOOKS.retina.albedo, subLayer: 'retina' },
  { key: 'ciliary', albedo: EYE_PLAIN_LOOKS.ciliary.albedo, subLayer: 'ciliary' },
  { key: 'iris', albedo: EYE_PLAIN_LOOKS.irisFront.albedo, subLayer: 'iris' },
  { key: 'lens_cortex', albedo: EYE_PLAIN_LOOKS.lens.albedo, subLayer: 'lens' },
  { key: 'lens_nucleus', albedo: [0.62, 0.5, 0.22], subLayer: 'lens' },
  { key: 'aqueous_front', albedo: null, subLayer: null },
  { key: 'aqueous_back', albedo: null, subLayer: null },
  { key: 'zonule', albedo: null, subLayer: null },
  { key: 'vitreous', albedo: null, subLayer: null },
] as const satisfies readonly EyeTissue[];
