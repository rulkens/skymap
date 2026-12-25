import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { dustDir } from '../utils/dustDir.ts';
import { dustRows } from '../utils/dustRows.ts';
import { fullIds } from '../utils/fullIds.ts';
import { mapFolder } from '../utils/mapFolder.ts';

/** The file behind `/api/trace/dust/:id/:what`, or null. */
export function traceDustFile(repoRoot: string, id: string, what: string): string | null {
  const full = id.startsWith('full-') && fullIds(repoRoot).includes(id.slice('full-'.length));
  const row = dustRows(repoRoot).find((r) => r.id === id);
  if (!row && !full) return null;
  if (what === 'column') return join(mapFolder(repoRoot, id), 'column.f32');
  if (what === 'coverage') return join(mapFolder(repoRoot, id), 'coverage.u8');
  if (!row) return join(mapFolder(repoRoot, id), 'photo.png');
  const folder = join(dustDir(repoRoot), id);
  const drawing = row.centrePx && row.files.find((f) => f.role === 'image')?.name;
  if (drawing && existsSync(join(folder, drawing))) return join(folder, drawing);
  return join(folder, 'derived/preview.png');
}
