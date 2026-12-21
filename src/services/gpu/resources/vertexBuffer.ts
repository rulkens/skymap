import type { VertexBufferSpec } from '../../../@types/rendering/resources/VertexBufferSpec';

export function vertexBuffer(label: string, bytes: number): VertexBufferSpec {
  return { kind: 'vertexBuffer', label, bytes };
}
