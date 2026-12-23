/**
 * The galaxies of the trace view: every curated galaxy, and every galaxy-dust
 * database row with an extracted column map.
 *
 * A dust row's photo is its own drawing where it is one (disc plane = image), otherwise the
 * extractor's deprojected preview, which holds the disc at (499.5, 499.5), radius 500.
 *
 * `full-<id>` is the same galaxy over its full disc, from `<id>/full/` (origin: README.md):
 * its annotation's radius 1 is the full radius, a `dust-<id>` one's the sharp map's footprint.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseFamousSeed } from '../../../parsers/famousSeed.ts';
import { RAW_DATA } from '../../../utils/io/rawDataRegistry.ts';
import { parseGalaxyAnnotation } from '../../../utils/galaxyStructure/parseGalaxyAnnotation.ts';
import type { GalaxyTrace } from '../../../@types/galaxyStructure/GalaxyTrace';
import type { GalaxyDustSeedRow } from '../../@types/trace/GalaxyDustSeedRow';
import type { TraceSubject } from '../../@types/trace/TraceSubject';
import { annotationHash } from '../annotationHash.ts';
import { statusOfDoc } from '../../ui/trace/utils/statusOfDoc.ts';
import { parseRecipe } from '../recipe.ts';
import { subjectTrace } from './subjectTrace.ts';
import { recipePath } from '../paths.ts';

const PREVIEW_DISC = { centerPx: [499.5, 499.5], radiusPx: 500, paDeg: 0, axisRatio: 1 } as const;

const dustDir = (repoRoot: string): string => resolve(repoRoot, RAW_DATA['galaxy-dust.dir'].path);

/** Where a dust id's column, coverage and trace lie. */
function mapFolder(repoRoot: string, id: string): string {
  const full = id.startsWith('full-');
  return join(dustDir(repoRoot), full ? id.slice('full-'.length) : id, full ? 'full' : 'derived');
}

/** The galaxies with a full-disc backdrop. */
function fullIds(repoRoot: string): string[] {
  const dir = dustDir(repoRoot);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((id) => existsSync(join(dir, id, 'full/photo.png')));
}

function readJson<T>(path: string): T | null {
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : null;
}

function dustRows(repoRoot: string): GalaxyDustSeedRow[] {
  const seed = resolve(repoRoot, RAW_DATA['galaxy-dust.seed'].path);
  return (readJson<GalaxyDustSeedRow[]>(seed) ?? []).filter((r) =>
    existsSync(join(dustDir(repoRoot), r.id, 'derived/column.f32')),
  );
}

function traceOf(repoRoot: string, id: string): TraceSubject['trace'] {
  const path = join(mapFolder(repoRoot, id), 'trace.json');
  if (!existsSync(path)) return null;
  const text = readFileSync(path, 'utf8');
  const raw = JSON.parse(text) as Partial<GalaxyTrace> | GalaxyTrace['curves'];
  const trace = 'curves' in raw ? raw : { curves: raw as GalaxyTrace['curves'] };
  const hash = createHash('sha1').update(text).digest('hex').slice(0, 12);
  return subjectTrace({
    ...(trace as GalaxyTrace),
    tracer: (trace as Partial<GalaxyTrace>).tracer || `file:${hash}`,
  });
}

function annotationOf(
  repoRoot: string,
  id: string,
): Pick<TraceSubject, 'annotation' | 'annotationHash' | 'annotationError' | 'unreadable'> {
  const path = resolve(repoRoot, RAW_DATA['galaxy-structures.dir'].path, `${id}.json`);
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  const hash = annotationHash(text);
  try {
    const annotation = text === null ? null : parseGalaxyAnnotation(text);
    return { annotation, annotationHash: hash };
  } catch (error) {
    // One broken file costs its own galaxy, not the list.
    const annotationError = (error as Error).message;
    return { annotation: null, annotationHash: hash, annotationError, unreadable: true };
  }
}

function dustOf(repoRoot: string, id: string): TraceSubject['dust'] {
  const meta = readJson<NonNullable<TraceSubject['dust']>>(
    join(mapFolder(repoRoot, id), 'column.json'),
  );
  return meta && { id, az: meta.az, rings: meta.rings, rMin: meta.rMin, rMax: meta.rMax };
}

export function loadTraceSubjects(repoRoot: string): TraceSubject[] {
  const rows = dustRows(repoRoot);
  const nameKey = (name: string): string => name.replace(/\s+/g, '').toLowerCase();
  const named = new Map(rows.map((r) => [nameKey(r.name), r.id]));

  const build = (
    base: Pick<TraceSubject, 'id' | 'name' | 'kind' | 'photo'>,
    dustId: string | undefined,
  ): TraceSubject => {
    const trace = traceOf(repoRoot, dustId ?? base.id);
    const saved = annotationOf(repoRoot, base.id);
    const { annotation } = saved;
    const dust = dustId ? dustOf(repoRoot, dustId) : null;
    return {
      ...base,
      dust,
      trace,
      ...saved,
      status: annotation ? statusOfDoc(annotation) : 'new',
      hasDust: dust !== null,
      hasTrace: trace !== null,
    };
  };

  const seed = resolve(repoRoot, RAW_DATA['famous.seed'].path);
  const famous = parseFamousSeed(readFileSync(seed, 'utf8')).flatMap((entry) => {
    const path = recipePath(repoRoot, entry.id);
    if (!existsSync(path)) return [];
    const recipe = parseRecipe(readFileSync(path, 'utf8'));
    const disk = recipe.disk;
    const dustId = entry.names.map((n) => named.get(nameKey(n))).find((hit) => hit !== undefined);
    const photo = {
      url: `/api/trace/photo/${entry.id}`,
      ...(recipe.source ? { authoredWidth: recipe.source.width } : {}),
      disc: disk
        ? {
            centerPx: disk.centerPx,
            radiusPx: disk.radiusPx,
            paDeg: disk.paDeg,
            axisRatio: disk.axisRatio ?? entry.axisRatio ?? 1,
          }
        : null,
      ...(entry.axisRatio !== undefined ? { catalogAxisRatio: entry.axisRatio } : {}),
    };
    return [
      build({ id: entry.id, name: entry.names[0] ?? entry.id, kind: 'famous', photo }, dustId),
    ];
  });

  const dust = rows.map((row) => {
    const photo = {
      url: `/api/trace/dust/${row.id}/photo`,
      disc: row.centrePx
        ? { centerPx: row.centrePx, radiusPx: row.discRadiusPx, paDeg: 0, axisRatio: 1 }
        : PREVIEW_DISC,
    };
    return build({ id: `dust-${row.id}`, name: row.name, kind: 'dust', photo }, row.id);
  });

  const full = fullIds(repoRoot).map((id) => {
    const name = rows.find((row) => row.id === id)?.name ?? id;
    const photo = { url: `/api/trace/dust/full-${id}/photo`, disc: PREVIEW_DISC };
    return build(
      { id: `full-${id}`, name: `${name} (full disc)`, kind: 'dust', photo },
      `full-${id}`,
    );
  });

  return [...full, ...dust, ...famous];
}

/** The file behind `/api/trace/dust/:id/:what`, or null. */
export function traceDustFile(repoRoot: string, id: string, what: string): string | null {
  const full = id.startsWith('full-') && fullIds(repoRoot).includes(id.slice('full-'.length));
  const row = dustRows(repoRoot).find((r) => r.id === id);
  if (!row && !full) return null;
  if (what === 'column') return join(mapFolder(repoRoot, id), 'column.f32');
  if (what === 'coverage') return join(mapFolder(repoRoot, id), 'coverage.u8');
  if (!row) return join(mapFolder(repoRoot, id), 'photo.png');
  const folder = join(dustDir(repoRoot), id);
  const drawing = row.centrePx && row.files.find((f) => f.role === 'image')?.name;
  if (drawing && existsSync(join(folder, drawing))) return join(folder, drawing);
  return join(folder, 'derived/preview.png');
}
