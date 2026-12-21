/**
 * A texture's fixed initial contents, written once at creation: texel `bytes` for the whole of
 * layer 0 (`bytesPerRow` unpadded: `writeTexture` is exempt from the 256-byte rule), or one decoded
 * bitmap per array layer (`undefined` leaves the layer empty).
 */
export type TextureContents =
  | { readonly bytes: ArrayBufferView; readonly bytesPerRow: number }
  | { readonly layers: readonly (ImageBitmap | undefined)[] };
