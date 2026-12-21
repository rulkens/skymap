import type { StructColumns } from '../../../packages/shared/src/@types/rendering/pipelines/StructColumns';
import type { StructLayout } from '../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { TypedWordViews } from '../../@types/gpu/TypedWordViews';
import { compileStructWriter } from './compileStructWriter';
import { typedWordViews } from './typedWordViews';

function scalars(
  dst: TypedWordViews[keyof TypedWordViews],
  col: ArrayLike<number>,
  at: number,
  stride: number,
  count: number,
): void {
  for (let i = 0, d = at; i < count; i++, d += stride) dst[d] = col[i]!;
}

function vec2s(
  dst: TypedWordViews[keyof TypedWordViews],
  col: ArrayLike<number>,
  at: number,
  stride: number,
  count: number,
): void {
  for (let i = 0, d = at, s = 0; i < count; i++, d += stride, s += 2) {
    dst[d] = col[s]!;
    dst[d + 1] = col[s + 1]!;
  }
}

function vec3s(
  dst: TypedWordViews[keyof TypedWordViews],
  col: ArrayLike<number>,
  at: number,
  stride: number,
  count: number,
): void {
  for (let i = 0, d = at, s = 0; i < count; i++, d += stride, s += 3) {
    dst[d] = col[s]!;
    dst[d + 1] = col[s + 1]!;
    dst[d + 2] = col[s + 2]!;
  }
}

function vec4s(
  dst: TypedWordViews[keyof TypedWordViews],
  col: ArrayLike<number>,
  at: number,
  stride: number,
  count: number,
): void {
  for (let i = 0, d = at, s = 0; i < count; i++, d += stride, s += 4) {
    dst[d] = col[s]!;
    dst[d + 1] = col[s + 1]!;
    dst[d + 2] = col[s + 2]!;
    dst[d + 3] = col[s + 3]!;
  }
}

/** One column of a matrix: `rows` numbers at each column's start, `rows` apart in the source. */
function matColumns(
  dst: Float32Array,
  col: ArrayLike<number>,
  at: number,
  stride: number,
  count: number,
  cols: number,
  rows: number,
  colWords: number,
): void {
  const size = cols * rows;
  for (let i = 0; i < count; i++)
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++)
        dst[at + i * stride + c * colWords + r] = col[i * size + c * rows + r]!;
}

/**
 * Writes `count` elements of an `array<Struct>` storage buffer from one array per field
 * ("columns", `components` numbers per instance), element `i` landing at `(firstIndex + i) *
 * layout.size`. Columns beat a value object per element: the field lookup happens once per call,
 * and each field is then one tight loop over the elements (the kind is decided per field, never per
 * element), touching only typed arrays and allocating nothing.
 */
export function writeInstances<V>(
  layout: StructLayout<V>,
  target: ArrayBufferView,
  columns: StructColumns<V>,
  count: number,
  firstIndex = 0,
): void {
  const ops = compileStructWriter(layout);
  const views = typedWordViews(target);
  const { kind, word, lanes, rows, colWords, path, strideWords } = ops;
  for (let k = 0; k < ops.count; k++) {
    const keys = path[k]!;
    let col: any = columns;
    for (let p = 0; p < keys.length; p++) col = col[keys[p]!];
    const at = firstIndex * strideWords + word[k]!;
    const code = kind[k]!;
    if (code === 6) {
      matColumns(views.f32, col, at, strideWords, count, lanes[k]!, rows[k]!, colWords[k]!);
      continue;
    }
    const dst = code % 3 === 0 ? views.f32 : code % 3 === 1 ? views.i32 : views.u32;
    const width = code < 3 ? 1 : lanes[k]!;
    if (width === 1) scalars(dst, col, at, strideWords, count);
    else if (width === 2) vec2s(dst, col, at, strideWords, count);
    else if (width === 3) vec3s(dst, col, at, strideWords, count);
    else vec4s(dst, col, at, strideWords, count);
  }
}
