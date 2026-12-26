/**
 * Fetch a galaxy thumbnail as a square ImageBitmap for atlas upload, or null.
 * Famous galaxies load their curated WebP; survey galaxies ask SDSS DR18, then
 * DSS2 where SDSS has no image, both for the same `fovArcmin` field. The browser
 * resizes during decode (`resizeWidth`), which saves a canvas blit per fetch.
 */

import { sdssThumbnailUrl } from '../../../../utils/math/sdssThumbnailUrl';
import { dssThumbnailUrl } from '../../../../utils/math/dssThumbnailUrl';
import { GALAXY_ATLAS_SLOT_SIDE } from '../data/galaxyAtlasSlotSide';
import { dataUrl } from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import type { FetchGalaxyBitmapInput } from '../@types/FetchGalaxyBitmapInput';
import type { DeadHostSet } from '../../../../@types/network/DeadHostSet';

// A `fetch()` promise that never settles holds a PriorityQueue slot
// (utils/concurrency/priorityQueue.ts) forever, and there are only
// MAX_CONCURRENT_FETCHES of them — a stalled endpoint (SDSS ImgCutout or CDS
// hips2fits under load) starves every other thumbnail behind it. The queue
// can't fix this: it's generic over any fetcher and has no opinion on what
// "too long" means for a given task, so settlement is the fetcher's contract
// and the deadline lives here. 30 s is generous — hips2fits legitimately takes
// 5-15 s under load — because the goal is "eventually settles", not "fast".
//
// The deadline bounds ONE request; `DeadHostSet` is what stops a host that is
// down from costing this much per galaxy. Both are needed: measured at boot,
// alasky connects and then sends nothing, so each request ran the full 30 s.
const FETCH_DEADLINE_MS = 30_000;

export async function fetchGalaxyBitmap(
  input: FetchGalaxyBitmapInput,
): Promise<ImageBitmap | null> {
  const { ra, dec, famousId, fetchHiRes, hiResTargetDim } = input;

  // One deadline signal covers the whole call, composed with the caller's
  // optional cancellation signal when given. AbortSignal.timeout and
  // AbortSignal.any are both baseline-available in every WebGPU-capable
  // browser, so no fallback polyfill is needed.
  const signal = input.signal
    ? AbortSignal.any([input.signal, AbortSignal.timeout(FETCH_DEADLINE_MS)])
    : AbortSignal.timeout(FETCH_DEADLINE_MS);

  // ── Hi-res famous branch ────────────────────────────────────────────────
  //
  // The high-resolution famous-galaxy LOD ships large WebPs to R2 (not the
  // committed repo) so we route them through dataUrl(), which prepends the
  // VITE_DATA_BASE_URL + '/data/' the R2 sync uploads under. A missing
  // file here is EXPECTED — many famous galaxies have no `full.webp`
  // upstream — so we return null instead of falling through to SDSS/DSS;
  // the caller drops back to the curated 128 px atlas tile in that case.
  // Falling through would pollute the hi-res texture array with a DSS plate
  // at the wrong angular scale.
  if (fetchHiRes && famousId) {
    const url = dataUrl(`images/famous-hires/${famousId}.webp`);
    const blob = await tryHost(url, undefined, signal, input.signal);
    if (!blob) return null;
    const dim = hiResTargetDim ?? GALAXY_ATLAS_SLOT_SIDE;
    try {
      return await createImageBitmap(blob, {
        resizeWidth: dim,
        resizeHeight: dim,
      });
    } catch {
      return null;
    }
  }

  // ── Famous shortcut ──────────────────────────────────────────────────────
  //
  // Curated famous-galaxy WebPs live at /images/famous/<id>.webp and are
  // committed to the repo alongside the other static assets.  When a famousId
  // is supplied we skip the SDSS → DSS chain entirely: the curated image is
  // higher quality and guaranteed present (a missing file is a build error
  // caught before deploy, not a silent runtime 404 we should fall back from).
  if (input.famousId !== undefined) {
    const url = `/images/famous/${input.famousId}.webp`;
    const blob = await tryHost(url, undefined, signal, input.signal);
    if (!blob) return null;
    try {
      return await createImageBitmap(blob, {
        resizeWidth: GALAXY_ATLAS_SLOT_SIDE,
        resizeHeight: GALAXY_ATLAS_SLOT_SIDE,
      });
    } catch {
      return null;
    }
  }

  const { fovArcmin, deadHosts } = input;

  // Try SDSS first.  ~70% of galaxies in the visible cloud will be in the
  // SDSS footprint when SDSS is the loaded source; for non-SDSS galaxy catalogs
  // (2MRS, GLADE) the SDSS attempt will fail more often, but it's cheap
  // and worth trying because SDSS images are sharper than DSS.
  const sdssBlob = await tryHost(
    sdssThumbnailUrl(ra, dec, GALAXY_ATLAS_SLOT_SIDE, fovArcmin),
    deadHosts,
    signal,
    input.signal,
  );
  if (sdssBlob) {
    try {
      return await createImageBitmap(sdssBlob, {
        resizeWidth: GALAXY_ATLAS_SLOT_SIDE,
        resizeHeight: GALAXY_ATLAS_SLOT_SIDE,
      });
    } catch {
      // fallthrough to DSS
    }
  }

  // DSS fallback (full-sky coverage).
  const dssBlob = await tryHost(
    dssThumbnailUrl(ra, dec, fovArcmin),
    deadHosts,
    signal,
    input.signal,
  );
  if (dssBlob) {
    try {
      return await createImageBitmap(dssBlob, {
        resizeWidth: GALAXY_ATLAS_SLOT_SIDE,
        resizeHeight: GALAXY_ATLAS_SLOT_SIDE,
      });
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Returns the blob on 2xx + image content-type; otherwise says WHY, because
 * the two failures mean opposite things to `DeadHostSet`. A 404 or an HTML
 * error page is the host answering "not here" — ordinary for a galaxy outside
 * the SDSS footprint. Only the throw means nothing answered at all.
 */
async function tryFetch(
  url: string,
  signal?: AbortSignal,
): Promise<{ blob?: Blob; hostAnswered: boolean }> {
  try {
    const res = await fetch(url, { signal, mode: 'cors' });
    if (!res.ok) return { hostAnswered: true };
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.startsWith('image/')) return { hostAnswered: true };
    return { blob: await res.blob(), hostAnswered: true };
  } catch {
    return { hostAnswered: false };
  }
}

/**
 * One source leg: skip the host outright if it's retired, otherwise attempt it
 * and record what happened. A SKIPPED leg records nothing — noting it would
 * make a retired host look like it kept failing.
 *
 * A caller-cancelled fetch is not the host's fault, so it isn't recorded
 * either. No production caller passes a signal today, but the guard stops a
 * future one from retiring a healthy host by navigating away mid-fetch.
 */
async function tryHost(
  url: string,
  deadHosts: DeadHostSet | undefined,
  signal?: AbortSignal,
  callerSignal?: AbortSignal,
): Promise<Blob | undefined> {
  if (deadHosts?.isDead(url)) return undefined;
  const { blob, hostAnswered } = await tryFetch(url, signal);
  if (!callerSignal?.aborted) deadHosts?.note(url, hostAnswered);
  return blob;
}
