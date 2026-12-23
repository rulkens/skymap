import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RAW_DATA } from '../../../utils/io/rawDataRegistry.ts';
import { parseGalaxyAnnotation } from '../../../utils/galaxyStructure/parseGalaxyAnnotation.ts';
import { statusOfDoc } from '../../ui/trace/utils/statusOfDoc.ts';
import { serialiseGalaxyAnnotation } from '../../../utils/galaxyStructure/serialiseGalaxyAnnotation.ts';

/** Write the owner's work on one galaxy; an annotation that says nothing removes the file. */
export function handleTraceAnnotation(opts: {
  repoRoot: string;
  id: string;
  /** Null removes the file: a drawn disc was undone, and nothing stands without one. */
  body: unknown;
}): { saved: boolean } {
  const dir = resolve(opts.repoRoot, RAW_DATA['galaxy-structures.dir'].path);
  const path = resolve(dir, `${opts.id}.json`);
  if (opts.body === null) {
    rmSync(path, { force: true });
    return { saved: false };
  }
  const annotation = parseGalaxyAnnotation(JSON.stringify(opts.body));
  if (annotation.id !== opts.id) throw new Error('annotation: id must be the route id');
  // A drawn disc is the owner's work too, judged or not.
  if (statusOfDoc(annotation) === 'new' && !annotation.disc.drawn) {
    rmSync(path, { force: true });
    return { saved: false };
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(path, serialiseGalaxyAnnotation(annotation));
  return { saved: true };
}
