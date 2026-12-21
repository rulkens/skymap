import type { TexturedDiskRenderer } from '../@types/TexturedDiskRenderer';

/** The hi-res array's view; until this and the atlas are both bound, `drawTexturedDisks` draws nothing. */
export function bindTexturedDiskHiRes(disks: TexturedDiskRenderer, view: GPUTextureView): void {
  disks.resources.views.set('hiRes', view);
}
