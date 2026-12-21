import type { TextureContents } from './TextureContents';

/**
 * A texture of fixed descriptor; materialises to a `GPUTexture` bound by its default view. Pick
 * `keyed` instead when the shape depends on data (a cube per size), `mapLayers` for a body's maps.
 * Only a named setter that owns it may replace it.
 */
export type TextureSpec = {
  readonly kind: 'texture';
  readonly label: string;
  readonly descriptor: Omit<GPUTextureDescriptor, 'label'>;
  /** Written once at creation (a LUT, a font atlas); absent for a texture a function fills. */
  readonly initial?: TextureContents;
};
