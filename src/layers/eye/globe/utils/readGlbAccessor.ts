import type { GlbDocument } from '../@types/geometry/GlbDocument';

const COMPONENT_ARRAYS = {
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
} as const;
const TYPE_WIDTHS: Readonly<Record<string, number>> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** One accessor's elements copied out of a GLB's binary chunk (`bin`) into their own array. */
export function readGlbAccessor(
  doc: GlbDocument,
  bin: Uint8Array,
  index: number,
): Uint16Array | Uint32Array | Float32Array {
  const accessor = doc.accessors[index];
  if (accessor === undefined) throw new Error(`GLB: no accessor ${index}`);
  const ArrayType = COMPONENT_ARRAYS[accessor.componentType as keyof typeof COMPONENT_ARRAYS];
  const width = TYPE_WIDTHS[accessor.type];
  const view = doc.bufferViews[accessor.bufferView];
  if (ArrayType === undefined || width === undefined || view === undefined) {
    throw new Error(
      `GLB: accessor ${index} is ${accessor.type} of component ${accessor.componentType}`,
    );
  }
  const elementBytes = width * ArrayType.BYTES_PER_ELEMENT;
  if (view.byteStride !== undefined && view.byteStride !== elementBytes) {
    throw new Error(`GLB: accessor ${index} is interleaved (stride ${view.byteStride})`);
  }
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  // A copy, so the array owns an aligned buffer whatever the chunk's offset in the file.
  const bytes = bin.slice(start, start + accessor.count * elementBytes);
  return new ArrayType(bytes.buffer);
}
