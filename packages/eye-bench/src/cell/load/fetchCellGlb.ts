import { dataUrl } from '../../../../shared/src/services/loading/fetchWithProgress';
import { CELL_GLB_PATH } from '../data/cellGlbPath.constant';

/** The baked cell's bytes, or null when the checkout has none: a 404, or the HTML page the dev
 * server answers an unknown path with. The data is local only, so a fresh clone lands here. */
export async function fetchCellGlb(): Promise<ArrayBuffer | null> {
  const response = await fetch(dataUrl(CELL_GLB_PATH));
  const html = response.headers.get('content-type')?.startsWith('text/html') === true;
  if (response.status === 404 || (response.ok && html)) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${CELL_GLB_PATH}`);
  return response.arrayBuffer();
}
