import type { LabelRecords } from '../../../../../@types/rendering/LabelRecords';
import { GLYPH_INSTANCE_BYTES } from '../../../../../data/labels/glyphInstanceBytes';
import { LABEL_RECORD_WORDS } from '../../../../../data/labels/labelRecordLayout';
import type { LabelRenderer } from '../@types/LabelRenderer';
import { labelGlyphCountOf } from './labelGlyphCountOf';

// What each renderer's buffers last took, keyed on the buffer it fills.
const uploaded = new WeakMap<GPUBuffer, { records: LabelRecords; generation: number }>();

/**
 * Upload the records' dirty word range (all of it for records this renderer has not seen), and
 * every glyph after a re-encode. The caller clears the dirty range.
 */
export function uploadLabelRecords(labels: LabelRenderer, records: LabelRecords): void {
  const { device, resources } = labels;
  const last = uploaded.get(resources.records);
  const fresh = last === undefined || last.records !== records;
  const glyphCount = labelGlyphCountOf(records);
  if ((fresh || records.generation !== last!.generation) && glyphCount > 0) {
    device.queue.writeBuffer(
      resources.glyphs,
      0,
      records.glyphF32,
      0,
      (glyphCount * GLYPH_INSTANCE_BYTES) / 4,
    );
  }
  uploaded.set(resources.records, { records, generation: records.generation });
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
