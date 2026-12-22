import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import type { BandPreviewLineSetValues } from '../@types/BandPreviewLineSetValues';
import { BAND_PREVIEW_LINE_SET_UNIFORMS } from '../render/uniforms/bandPreviewLineSetUniforms';

/** One line set's `LineSet` block, as its uniform buffer holds it from creation. */
export function bandPreviewLineSetBlock(
  values: BandPreviewLineSetValues,
): Float32Array<ArrayBuffer> {
  const block = new Float32Array(BAND_PREVIEW_LINE_SET_UNIFORMS.size >> 2);
  writeUniforms(BAND_PREVIEW_LINE_SET_UNIFORMS, block, values);
  return block;
}
