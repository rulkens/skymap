import type { DiscFinderReply } from '../../@types/discFinder/DiscFinderReply';
import { findGalaxyDisc } from '../../../galaxy-renderer/src/matcher/discFinder/findGalaxyDisc';
import { imageFromPixels } from '../../../galaxy-renderer/src/matcher/discFinder/imageFromPixels';
import { FINDER_PHOTO_PX } from './discFinder.constants';

// The finder takes seconds on a large photo, so it runs off the page's thread.
self.onmessage = async ({ data: url }: MessageEvent<string>) => {
  let reply: DiscFinderReply;
  try {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob());
    const k = Math.min(1, FINDER_PHOTO_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = new OffscreenCanvas(Math.round(bitmap.width * k), Math.round(bitmap.height * k));
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    reply = { finding: findGalaxyDisc(imageFromPixels(pixels)), width: canvas.width };
  } catch (error) {
    reply = { error: String(error) };
  }
  self.postMessage(reply);
};
