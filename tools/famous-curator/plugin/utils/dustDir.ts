import { resolve } from 'node:path';
import { RAW_DATA } from '../../../utils/io/rawDataRegistry.ts';

export function dustDir(repoRoot: string): string {
  return resolve(repoRoot, RAW_DATA['galaxy-dust.dir'].path);
}
