import type { TextureSpec } from '../../../@types/rendering/resources/TextureSpec';

export function textureSpec(label: string, descriptor: TextureSpec['descriptor']): TextureSpec {
  return { kind: 'texture', label, descriptor };
}
