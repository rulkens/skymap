import type { LabelRecords } from '../../../../../@types/rendering/LabelRecords';
import { GLYPH_INSTANCE_BYTES } from '../../../../../data/labels/glyphInstanceBytes';
import { LABEL_RECORD_WORDS } from '../../../../../data/labels/labelRecordLayout';
import type { LabelRenderer } from '../@types/LabelRenderer';
import { labelGlyphCountOf } from './labelGlyphCountOf';

/**
 * Upload the records' dirty word range (all of it for records this renderer has not seen), and
 * every glyph after a re-encode. The caller clears the dirty range.
 */
export function uploadLabelRecords(labels: LabelRenderer, records: LabelRecords): void {
  const { device, resources } = labels;
  const last = records.uploadedGeneration.get(resources.records);
  const fresh = last === undefined;
  const glyphCount = labelGlyphCountOf(records);
  if ((fresh || records.generation !== last) && glyphCount > 0) {
    device.queue.writeBuffer(
      resources.glyphs,
      0,
      records.glyphF32,
      0,
      (glyphCount * GLYPH_INSTANCE_BYTES) / 4,
    );
  }
  records.uploadedGeneration.set(resources.records, records.generation);
  const from = fresh ? 0 : records.dirtyFrom;
  const to = fresh ? records.count : Math.min(records.dirtyTo, records.count);
  if (to > from) {
    device.queue.writeBuffer(
      resources.records,
      from * LABEL_RECORD_WORDS * 4,
      records.f32,
      from * LABEL_RECORD_WORDS,
      (to - from) * LABEL_RECORD_WORDS,
    );
  }
}
