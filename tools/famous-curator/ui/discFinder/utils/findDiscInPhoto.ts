import type { GalaxyDiscFinding } from '../../../../galaxy-renderer/@types/matcher/GalaxyDiscFinding';
import type { DiscFinderReply } from '../../../@types/discFinder/DiscFinderReply';

/** The finding for the photo at `url`, its disc in pixels of an image `width` wide. */
export function findDiscInPhoto(url: string, width: number): Promise<GalaxyDiscFinding> {
  const worker = new Worker(new URL('../discFinder.worker.ts', import.meta.url), {
    type: 'module',
  });
  return new Promise<GalaxyDiscFinding>((resolve, reject) => {
    worker.onerror = (event) => reject(new Error(event.message));
    worker.onmessage = ({ data }: MessageEvent<DiscFinderReply>) => {
      if ('error' in data) {
        reject(new Error(data.error));
        return;
      }
      const k = width / data.width;
      const { centerPx, radiusPx } = data.finding.disc;
      resolve({
        ...data.finding,
        disc: {
          ...data.finding.disc,
          centerPx: [centerPx[0] * k, centerPx[1] * k],
          radiusPx: radiusPx * k,
        },
      });
    };
    // Resolved against the page: a worker's own base is its script's URL.
    worker.postMessage(new URL(url, window.location.href).href);
  }).finally(() => worker.terminate());
}
