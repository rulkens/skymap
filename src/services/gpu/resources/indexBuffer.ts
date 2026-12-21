import type { ResizableBufferSpec } from '../../../@types/rendering/resources/ResizableBufferSpec';

/** An index buffer whose size arrives with its data; always `{ resizable: true }`. */
export function indexBuffer(options: {
  readonly resizable: true;
  readonly initialBytes?: number;
}): ResizableBufferSpec {
  return { kind: 'indexBuffer', ...options };
}
