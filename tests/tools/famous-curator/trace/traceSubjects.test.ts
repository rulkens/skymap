import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadTraceSubjects } from '../../../../tools/famous-curator/plugin/routes/traceSubjects';

describe('loadTraceSubjects', () => {
  let repoRoot: string;
  const put = (path: string, text: string): void => {
    mkdirSync(dirname(join(repoRoot, path)), { recursive: true });
    writeFileSync(join(repoRoot, path), text);
  };
  beforeEach(() => {
    repoRoot = mkdtempSync(join(tmpdir(), 'subjects-'));
    put('data/seeds/famous_galaxies.seed.json', '[]');
    for (const id of ['good', 'bad']) put(`data/raw/galaxy-dust/${id}/full/photo.png`, '');
  });
  afterEach(() => rmSync(repoRoot, { recursive: true }));

  it('lists every galaxy when one of them has a file it cannot read', () => {
    put('data/seeds/galaxy_structures/full-bad.json', '{ half');
    const [bad, good] = loadTraceSubjects(repoRoot).sort((a, b) => a.id.localeCompare(b.id));
    expect(bad).toMatchObject({ id: 'full-bad', unreadable: true, annotation: null });
    expect(bad!.annotationError).toMatch(/JSON/);
    expect(good).toMatchObject({ id: 'full-good', annotationHash: 'none' });
    expect(good!.unreadable).toBeUndefined();
  });
});
