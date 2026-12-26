import type { LabelRecords } from '../../@types/rendering/LabelRecords';
import type { LoadedFontAtlases } from '../../@types/rendering/LoadedFontAtlases';
import { LABEL_RECORD_WORDS } from '../../data/labels/labelRecordLayout';

/** createLabelRecords — an empty `LabelRecords` with room for `capacity` records and `glyphCapacity` glyphs. */
export function createLabelRecords(
  capacity: number,
  glyphCapacity: number,
  metricsByFont: LoadedFontAtlases['metricsByFont'],
): LabelRecords {
  const words = new ArrayBuffer(capacity * LABEL_RECORD_WORDS * 4);
  return {
    capacity,
    count: 0,
    f32: new Float32Array(words),
    u32: new Uint32Array(words),
    glyphCapacity,
    glyphs: {
      localOffset: new Float32Array(glyphCapacity * 2),
      localSize: new Float32Array(glyphCapacity * 2),
      uvRect: new Float32Array(glyphCapacity * 4),
      labelIndex: new Uint32Array(glyphCapacity),
      fontIndex: new Uint32Array(glyphCapacity),
    },
    metricsByFont,
    source: new Uint16Array(capacity),
    anchorIds: new Array<string | null>(capacity).fill(null),
    fadeKeys: new Array<string | null>(capacity).fill(null),
    keys: new Array<string>(capacity).fill(''),
    textBox: new Float32Array(capacity * 4),
    toggleAddresses: [],
    encoded: new Map(),
    generation: 0,
    uploadedGeneration: new WeakMap(),
    dirtyFrom: 0,
    dirtyTo: 0,
  };
}
