import type { IndexBufferSpec } from '../../../@types/rendering/resources/IndexBufferSpec';
import type { ResizableBufferSpec } from '../../../@types/rendering/resources/ResizableBufferSpec';

/**
 * An index buffer: fixed (`bytes`, filled from `initial` at creation) or `{ resizable: true }`
 * when the size arrives with data.
 */
export function indexBuffer(bytes: number, initial?: ArrayBufferView): IndexBufferSpec;
export function indexBuffer(options: {
  readonly resizable: true;
  readonly initialBytes?: number;
}): ResizableBufferSpec;
export function indexBuffer(
  first: number | { readonly resizable: true; readonly initialBytes?: number },
  initial?: ArrayBufferView,
): IndexBufferSpec | ResizableBufferSpec {
  return typeof first === 'number'
    ? { kind: 'indexBuffer', bytes: first, initial }
    : { kind: 'indexBuffer', ...first };
}
