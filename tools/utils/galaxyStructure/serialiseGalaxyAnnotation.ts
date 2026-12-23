import type { GalaxyAnnotation } from '../../@types/galaxyStructure/GalaxyAnnotation';

/** Committed JSON: numbers rounded to 5 places, each flat object or array on one line. */
export function serialiseGalaxyAnnotation(annotation: GalaxyAnnotation): string {
  const rounded = JSON.stringify(
    annotation,
    (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v),
    2,
  );
  const flat = rounded.replace(/[[{]\n\s+[^[\]{}]*?\n\s*[\]}]/g, (block) =>
    block.replace(/\n\s*/g, ' ').replace(/^\[ /, '[').replace(/ \]$/, ']'),
  );
  return flat + '\n';
}
