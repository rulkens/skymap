import { join } from 'node:path';
import type { TraceSubject } from '../../@types/trace/TraceSubject';
import { mapFolder } from './mapFolder.ts';
import { readJson } from './readJson.ts';

export function dustOf(repoRoot: string, id: string): TraceSubject['dust'] {
  const meta = readJson<NonNullable<TraceSubject['dust']>>(
    join(mapFolder(repoRoot, id), 'column.json'),
  );
  return meta && { id, az: meta.az, rings: meta.rings, rMin: meta.rMin, rMax: meta.rMax };
}
