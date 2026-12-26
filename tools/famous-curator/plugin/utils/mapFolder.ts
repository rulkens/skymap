import { join } from 'node:path';
import { dustDir } from './dustDir.ts';

/** Where a dust id's column, coverage and trace lie. */
export function mapFolder(repoRoot: string, id: string): string {
  const full = id.startsWith('full-');
  return join(dustDir(repoRoot), full ? id.slice('full-'.length) : id, full ? 'full' : 'derived');
}
