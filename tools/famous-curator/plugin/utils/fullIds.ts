import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { dustDir } from './dustDir.ts';

/** The galaxies with a full-disc backdrop. */
export function fullIds(repoRoot: string): string[] {
  const dir = dustDir(repoRoot);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((id) => existsSync(join(dir, id, 'full/photo.png')));
}
