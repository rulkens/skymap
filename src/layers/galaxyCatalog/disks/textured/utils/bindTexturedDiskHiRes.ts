import type { TexturedDiskViews } from '../@types/TexturedDiskViews';

/** The hi-res array's view; until this and the atlas are both bound, `drawTexturedDisks` draws nothing. */
export function bindTexturedDiskHiRes(views: TexturedDiskViews, view: GPUTextureView): void {
  views.hiRes = view;
}
