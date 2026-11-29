import { dataUrl } from '../../../../../packages/shared/src/services/loading/fetchWithProgress';

/** A baked cell file's bytes, or null when the checkout has none: a 404, or the HTML page the dev
 * server answers an unknown path with. The data is local only, so a fresh clone lands here. */
export async function fetchCellGlb(path: string): Promise<ArrayBuffer | null> {
  const response = await fetch(dataUrl(path));
  const html = response.headers.get('content-type')?.startsWith('text/html') === true;
  if (response.status === 404 || (response.ok && html)) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
  return response.arrayBuffer();
}
