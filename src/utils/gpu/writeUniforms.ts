import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import { compileStructWriter } from './compileStructWriter';
import { typedWordViews } from './typedWordViews';

/**
 * Writes `values` into `target` at the offsets `layout` (a shader's `structs.X.uniform`, computed
 * from the WGSL itself) gives each field. Every non-padding field is required by the value type;
 * padding is never written. `byteOffset` places the struct inside a larger buffer (a ring slot).
 */
export function writeUniforms<V>(
  layout: StructLayout<V>,
  target: ArrayBufferView,
  values: V,
  byteOffset = 0,
): void {
  const ops = compileStructWriter(layout);
  const { f32, i32, u32 } = typedWordViews(target);
  const base = byteOffset >> 2;
  const { kind, word, lanes, rows, colWords, path } = ops;
  for (let k = 0; k < ops.count; k++) {
    const keys = path[k]!;
    let v: any = values;
    for (let p = 0; p < keys.length; p++) v = v[keys[p]!];
    const at = base + word[k]!;
    switch (kind[k]) {
      case 0:
        f32[at] = v;
        break;
      case 1:
        i32[at] = v;
        break;
      case 2:
        u32[at] = v;
        break;
      case 3:
        for (let i = 0; i < lanes[k]!; i++) f32[at + i] = v[i];
        break;
      case 4:
        for (let i = 0; i < lanes[k]!; i++) i32[at + i] = v[i];
        break;
      case 5:
        for (let i = 0; i < lanes[k]!; i++) u32[at + i] = v[i];
        break;
      default: {
        const r = rows[k]!;
        for (let c = 0; c < lanes[k]!; c++)
          for (let j = 0; j < r; j++) f32[at + c * colWords[k]! + j] = v[c * r + j];
      }
    }
  }
}
