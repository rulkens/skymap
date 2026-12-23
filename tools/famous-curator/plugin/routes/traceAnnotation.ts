import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RAW_DATA } from '../../../utils/io/rawDataRegistry.ts';
import { parseGalaxyAnnotation } from '../../../utils/galaxyStructure/parseGalaxyAnnotation.ts';
import { statusOfDoc } from '../../ui/trace/utils/statusOfDoc.ts';
import { serialiseGalaxyAnnotation } from '../../../utils/galaxyStructure/serialiseGalaxyAnnotation.ts';
import { annotationHash } from '../annotationHash.ts';
import { ConflictError } from './ConflictError.ts';

/** Write the owner's work on one galaxy; an annotation that says nothing removes the file. */
export function handleTraceAnnotation(opts: {
  repoRoot: string;
  id: string;
  /** Null removes the file: a drawn disc was undone, and nothing stands without one. */
  body: unknown;
  /** The hash of the file the work was made from; `*`, or none given, writes over any. */
  base?: string;
}): { saved: boolean; hash: string } {
  const dir = resolve(opts.repoRoot, RAW_DATA['galaxy-structures.dir'].path);
  const path = resolve(dir, `${opts.id}.json`);
  const onDisk = existsSync(path) ? readFileSync(path, 'utf8') : null;
  if (onDisk !== null) {
    // Whatever it holds is someone's work: a half-written or hand-edited file stays.
    try {
      parseGalaxyAnnotation(onDisk);
    } catch (error) {
      const why = (error as Error).message;
      throw new Error(`annotation: ${opts.id}.json on disk is unreadable, left as it is: ${why}`);
    }
  }
  if (opts.base !== undefined && opts.base !== '*' && opts.base !== annotationHash(onDisk)) {
    throw new ConflictError();
  }
  const removed = { saved: false, hash: annotationHash(null) };
  if (opts.body === null) {
    rmSync(path, { force: true });
    return removed;
  }
  const annotation = parseGalaxyAnnotation(JSON.stringify(opts.body));
  if (annotation.id !== opts.id) throw new Error('annotation: id must be the route id');
  // A drawn disc is the owner's work too, judged or not.
  if (statusOfDoc(annotation) === 'new' && !annotation.disc.drawn) {
    rmSync(path, { force: true });
    return removed;
  }
  mkdirSync(dir, { recursive: true });
  const text = serialiseGalaxyAnnotation(annotation);
  writeFileSync(path, text);
  return { saved: true, hash: annotationHash(text) };
}
