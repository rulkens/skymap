import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseGalaxyAnnotation } from '../../../utils/galaxyStructure/parseGalaxyAnnotation.ts';
import { RAW_DATA } from '../../../utils/io/rawDataRegistry.ts';
import type { TraceSubject } from '../../@types/trace/TraceSubject';
import { annotationHash } from '../annotationHash.ts';

export function annotationOf(
  repoRoot: string,
  id: string,
): Pick<TraceSubject, 'annotation' | 'annotationHash' | 'annotationError'> {
  const path = resolve(repoRoot, RAW_DATA['galaxy-structures.dir'].path, `${id}.json`);
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  const hash = annotationHash(text);
  try {
    const annotation = text === null ? null : parseGalaxyAnnotation(text);
    return { annotation, annotationHash: hash };
  } catch (error) {
    // One broken file costs its own galaxy, not the list.
    const annotationError = (error as Error).message;
    return { annotation: null, annotationHash: hash, annotationError };
  }
}
