import type { TexturedDiskViews } from '../@types/TexturedDiskViews';

/** Once is enough: the atlas texture keeps its identity, and a new view just replaces the old. */
export function bindTexturedDiskAtlas(views: TexturedDiskViews, view: GPUTextureView): void {
  views.atlas = view;
}
