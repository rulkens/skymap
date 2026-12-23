import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  fetchWithCache,
  sourceCacheKey,
  type DownloadedImage,
} from '../../../famous/sourceImageCache.ts';
import { rawDataPath } from '../../../utils/io/rawDataRegistry.ts';
import { resolveWikipediaMedia } from '../../ui/wikipediaMedia.ts';
import { parseNoirLabPage } from '../noirlabResolver.ts';
import { parseRecipe } from '../recipe.ts';
import { UpstreamError } from './resolve.ts';
import { recipePath } from '../paths.ts';

/** Its message is what the photo panel shows, so it names the host and not the URL. */
const unavailable = (url: string, what: string): UpstreamError =>
  new UpstreamError(`Photo not available: ${new URL(url).hostname.replace(/^www\./, '')} ${what}`);

const get = async (url: string): Promise<Response> => {
  const res = await fetch(url, { headers: { 'User-Agent': 'astro-curator-client/1.0' } }).catch(
    () => {
      throw unavailable(url, 'could not be reached');
    },
  );
  if (res.status === 401 || res.status === 403) throw unavailable(url, 'refused the download');
  if (!res.ok) throw unavailable(url, `answered HTTP ${res.status}`);
  return res;
};

async function resolveSource(sourceUrl: string): Promise<string> {
  const wiki = await resolveWikipediaMedia(sourceUrl, get as typeof fetch);
  const url = wiki?.directUrl ?? sourceUrl;
  if (new URL(url).hostname.endsWith('noirlab.edu') && !/\.(jpe?g|png|tiff?)$/i.test(url)) {
    return parseNoirLabPage(await (await get(url)).text(), url)?.directUrl ?? url;
  }
  return url;
}

/**
 * The curated photo of one galaxy, from the curator's source cache. `<key(page)>.url` beside an
 * entry remembers which file a source page resolved to, so only the first open asks the page.
 */
export async function handleTracePhoto(repoRoot: string, id: string): Promise<DownloadedImage> {
  const { sourceUrl } = parseRecipe(readFileSync(recipePath(repoRoot, id), 'utf8')).metadata;
  const cacheDir = rawDataPath('famous.source-cache-dir');
  const pointer = join(cacheDir, `${sourceCacheKey(sourceUrl)}.url`);
  const known = existsSync(pointer)
    ? readFileSync(pointer, 'utf8')
    : existsSync(join(cacheDir, `${sourceCacheKey(sourceUrl)}.bin`))
      ? sourceUrl
      : null;
  const url = known ?? (await resolveSource(sourceUrl));
  const image = await fetchWithCache(url, {
    cacheDir,
    download: async (u) => {
      const res = await get(u);
      return {
        bytes: Buffer.from(await res.arrayBuffer()),
        mediaType: res.headers.get('content-type') ?? 'application/octet-stream',
      };
    },
  });
  if (url !== known) writeFileSync(pointer, url);
  return image;
}
