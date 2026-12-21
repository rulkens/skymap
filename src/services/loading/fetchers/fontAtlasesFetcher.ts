import type { Fetcher } from '../../../../packages/shared/src/@types/loading/Fetcher';
import { parseFontMetrics } from '../../gpu/labelLayout/fontMetrics';
import type { RawBMFont } from '../../../@types/rendering/RawBMFont';
import type { LoadedFontAtlases } from '../../../@types/rendering/LoadedFontAtlases';
import type { FontMetrics } from '../../../@types/rendering/FontMetrics';
import { FONT_IDS } from '../../../data/fonts';
import type { FontId } from '../../../@types/data/FontId';

// Relative: the atlases ride the static shell (Vite `public/` in dev, Workers Assets in prod),
// never the R2 catalog manifest.
const FONT_BASE = '/fonts';

// The WebP is lossless MSDF (`tools/buildFontAtlas.ts`); a 200 that is the SPA fallback's HTML
// fails the JSON parse or the image decode, and the slot retries.
async function loadOneFont(
  id: FontId,
  signal: AbortSignal,
): Promise<readonly [FontMetrics, ImageBitmap]> {
  const [json, bitmap] = await Promise.all([
    fetch(`${FONT_BASE}/${id}.json`, { signal }).then((r) => {
      if (!r.ok) throw new Error(`failed to fetch ${id}.json: ${r.status}`);
      return r.json() as Promise<RawBMFont>;
    }),
    fetch(`${FONT_BASE}/${id}.webp`, { signal })
      .then((r) => {
        if (!r.ok) throw new Error(`failed to fetch ${id}.webp: ${r.status}`);
        return r.blob();
      })
      .then(createImageBitmap),
  ]);
  return [parseFontMetrics(json), bitmap] as const;
}

/**
 * Every registered MSDF atlas (`src/data/fonts.ts`), fetched and decoded in parallel: one
 * `FontMetrics` per font id, and the decoded bitmaps in `FONT_IDS` order, so `bitmaps[i]` is
 * texture-array layer `i`.
 */
export const fontAtlasesFetcher: Fetcher<LoadedFontAtlases, void> = async (_req, signal) => {
  const loaded = await Promise.all(FONT_IDS.map((id) => loadOneFont(id, signal)));
  // `Object.fromEntries` would lose the `FontId` key typing.
  const metricsByFont: Partial<Record<FontId, FontMetrics>> = {};
  const bitmaps: ImageBitmap[] = [];
  FONT_IDS.forEach((id, i) => {
    const [metrics, bitmap] = loaded[i]!;
    metricsByFont[id] = metrics;
    bitmaps.push(bitmap);
  });
  return { metricsByFont: metricsByFont as Readonly<Record<FontId, FontMetrics>>, bitmaps };
};
