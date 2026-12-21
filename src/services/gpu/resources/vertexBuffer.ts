import type { ResizableBufferSpec } from '../../../@types/rendering/resources/ResizableBufferSpec';
import type { VertexBufferSpec } from '../../../@types/rendering/resources/VertexBufferSpec';

/**
 * A vertex buffer: fixed (a static quad via `initial`, or an instance buffer of a known cap a draw
 * refills), or `{ resizable: true }` when the size grows or arrives with data. For geometry of a
 * known mesh use `meshBuffers`.
 */
export function vertexBuffer(bytes: number, initial?: ArrayBufferView): VertexBufferSpec;
export function vertexBuffer(options: {
  readonly resizable: true;
  readonly initialBytes?: number;
}): ResizableBufferSpec;
export function vertexBuffer(
  first: number | { readonly resizable: true; readonly initialBytes?: number },
  initial?: ArrayBufferView,
): VertexBufferSpec | ResizableBufferSpec {
  return typeof first === 'number'
    ? { kind: 'vertexBuffer', bytes: first, initial }
    : { kind: 'vertexBuffer', ...first };
}
