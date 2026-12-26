import { BLUE_NOISE_MASK_SLICES } from '../../../../../data/volume/blueNoiseMask';

// Caps `inputs.jitterIndex` (never wrapped upstream) so the integer survives the f32 uniform.
// A multiple of the mask's slice count, so the wrap never breaks the shader's slice cycle.
export const JITTER_INDEX_WRAP = BLUE_NOISE_MASK_SLICES * 62_500;
