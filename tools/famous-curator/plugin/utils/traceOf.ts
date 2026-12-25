import { join } from 'node:path';
import type { GalaxyTrace } from '../../../@types/galaxyStructure/GalaxyTrace';
import type { TraceSubject } from '../../@types/trace/TraceSubject';
import { subjectTrace } from '../routes/subjectTrace.ts';
import { mapFolder } from './mapFolder.ts';
import { readJson } from './readJson.ts';

export function traceOf(repoRoot: string, id: string): TraceSubject['trace'] {
  const trace = readJson<GalaxyTrace>(join(mapFolder(repoRoot, id), 'trace.json'));
  return trace && subjectTrace(trace);
}
