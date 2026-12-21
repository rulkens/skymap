import type { TexturedDiskRenderer } from '../@types/TexturedDiskRenderer';

/** Once is enough: the atlas texture keeps its identity, and a new view just replaces the old. */
export function bindTexturedDiskAtlas(disks: TexturedDiskRenderer, view: GPUTextureView): void {
  disks.resources.views.set('atlas', view);
}
