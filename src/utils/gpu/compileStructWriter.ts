import type { FieldLayout } from '../../../packages/shared/src/@types/rendering/pipelines/FieldLayout';
import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { StructLeaf } from '../../@types/gpu/StructLeaf';
import type { StructWriterOps } from '../../@types/gpu/StructWriterOps';

const KIND = { f32: 0, i32: 1, u32: 2 } as const;
const cache = new WeakMap<StructLayout, StructWriterOps>();

function collect(
  field: FieldLayout,
  byteBase: number,
  path: (string | number)[],
  out: StructLeaf[],
): void {
  const word = (byteBase + field.offset) / 4;
  switch (field.kind) {
    case 'scalar':
      out.push({ kind: KIND[field.scalar], word, lanes: 1, rows: 1, colWords: 0, path });
      return;
    case 'vec':
      out.push({
        kind: 3 + KIND[field.scalar],
        word,
        lanes: field.lanes,
        rows: 1,
        colWords: 0,
        path,
      });
      return;
    case 'mat':
      out.push({
        kind: 6,
        word,
        lanes: field.cols,
        rows: field.rows,
        colWords: field.colStride / 4,
        path,
      });
      return;
    case 'array':
      for (let i = 0; i < field.count; i++)
        collect(field.element, byteBase + field.offset + i * field.stride, [...path, i], out);
      return;
    case 'struct':
      for (const [name, child] of Object.entries(field.fields))
        if (!name.startsWith('_')) collect(child, byteBase + field.offset, [...path, name], out);
  }
}

/**
 * Flattens a struct layout into `StructWriterOps`, cached per layout object, so the per-frame
 * writers (`writeUniforms`, `writeInstances`) walk plain integer arrays: no key enumeration, no
 * type-string tests. Padding fields (`_…`) get no op, so they stay whatever the target held (zero
 * for a fresh scratch).
 */
export function compileStructWriter(layout: StructLayout): StructWriterOps {
  const known = cache.get(layout);
  if (known) return known;
  const leaves: StructLeaf[] = [];
  for (const [name, field] of Object.entries(layout.fields))
    if (!name.startsWith('_')) collect(field, 0, [name], leaves);
  const ops: StructWriterOps = {
    count: leaves.length,
    kind: Int32Array.from(leaves, (l) => l.kind),
    word: Int32Array.from(leaves, (l) => l.word),
    lanes: Int32Array.from(leaves, (l) => l.lanes),
    rows: Int32Array.from(leaves, (l) => l.rows),
    colWords: Int32Array.from(leaves, (l) => l.colWords),
    path: leaves.map((l) => l.path),
    strideWords: layout.size / 4,
  };
  cache.set(layout, ops);
  return ops;
}
