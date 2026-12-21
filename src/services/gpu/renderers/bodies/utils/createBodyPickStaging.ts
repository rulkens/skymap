import type { BodyPickStaging } from '../@types/BodyPickStaging';
import { BODY_PICK_GLINT_STRIDE } from '../data/bodyPickGlintStride';
import { BODY_PICK_INITIAL_POINTS } from '../data/bodyPickInitialPoints';

export function createBodyPickStaging(): BodyPickStaging {
  const bytes = new ArrayBuffer(BODY_PICK_INITIAL_POINTS * BODY_PICK_GLINT_STRIDE);
  return { bytes, f32: new Float32Array(bytes), u32: new Uint32Array(bytes) };
}
