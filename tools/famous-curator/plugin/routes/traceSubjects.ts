import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseFamousSeed } from '../../../parsers/famousSeed.ts';
import { RAW_DATA } from '../../../utils/io/rawDataRegistry.ts';
import type { TraceSubject } from '../../@types/trace/TraceSubject';
import { statusOfDoc } from '../../ui/trace/utils/statusOfDoc.ts';
import { parseRecipe } from '../recipe.ts';
import { recipePath } from '../paths.ts';
import { annotationOf } from '../utils/annotationOf.ts';
import { dustOf } from '../utils/dustOf.ts';
import { dustRows } from '../utils/dustRows.ts';
import { fullIds } from '../utils/fullIds.ts';
import { traceOf } from '../utils/traceOf.ts';

const PREVIEW_DISC = { centerPx: [499.5, 499.5], radiusPx: 500, paDeg: 0, axisRatio: 1 } as const;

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
