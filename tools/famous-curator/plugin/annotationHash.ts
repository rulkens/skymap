import { createHash } from 'node:crypto';

/** Names one state of an annotation file, for a write to say what it was made from. */
export function annotationHash(text: string | null): string {
  return text === null ? 'none' : createHash('sha1').update(text).digest('hex').slice(0, 12);
}
