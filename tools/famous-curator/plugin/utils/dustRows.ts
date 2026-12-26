import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { RAW_DATA } from '../../../utils/io/rawDataRegistry.ts';
import type { GalaxyDustSeedRow } from '../../@types/trace/GalaxyDustSeedRow';
import { dustDir } from './dustDir.ts';
import { readJson } from './readJson.ts';

export function dustRows(repoRoot: string): GalaxyDustSeedRow[] {
  const seed = resolve(repoRoot, RAW_DATA['galaxy-dust.seed'].path);
  return (readJson<GalaxyDustSeedRow[]>(seed) ?? []).filter((r) =>
    existsSync(join(dustDir(repoRoot), r.id, 'derived/column.f32')),
  );
}
