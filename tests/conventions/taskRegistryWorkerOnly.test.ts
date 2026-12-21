/**
 * Only the worker body and the dev-only inline runner import `taskRegistry` at runtime. Any other
 * runtime import puts every task loader in the main graph, and Vite then emits a second,
 * never-fetched copy of each task chunk into every deploy. Type-only imports are erased and fine.
 */
import { expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../helpers/conventions/walkFiles';

const ALLOWED = ['src/services/taskPool/taskWorker.ts', 'src/services/taskPool/runTaskInline.ts'];

const importsRegistryAtRuntime = (path: string): boolean =>
  parseOnlyProject
    .addSourceFileAtPath(path)
    .getImportDeclarations()
    .some(
      (d) =>
        /\/taskRegistry$/.test(d.getModuleSpecifierValue()) &&
        !d.isTypeOnly() &&
        !d.getNamedImports().every((n) => n.isTypeOnly()),
    );

it('no module but the worker body and the inline runner imports taskRegistry at runtime', () => {
  const files = walkFiles('src', ['.ts', '.tsx']);
  expect(files.length).toBeGreaterThan(0);
  const offenders = files.filter(
    (f) => !ALLOWED.some((a) => f.endsWith(a)) && importsRegistryAtRuntime(f),
  );
  expect(offenders).toEqual([]);
});

it('the sweep sees the allowed importers (it does not pass blind)', () => {
  expect(ALLOWED.every((a) => importsRegistryAtRuntime(a))).toBe(true);
});
