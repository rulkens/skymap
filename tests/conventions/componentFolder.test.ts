/**
 * A component file `<Name>.tsx` lives in its own `<Name>/` folder, beside its stylesheet and
 * helpers, and default-exports the component. Containers stay flat in their `containers/<concern>/`
 * folder. One SCOPES row per tree; `allowed` is today's debt and only shrinks: a listed file must
 * still fail.
 */
import { basename, dirname, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../helpers/conventions/walkFiles';

type Scope = {
  readonly name: string;
  readonly roots: readonly string[];
  readonly allowed: readonly string[];
};

const SCOPES: readonly Scope[] = [
  { name: 'mcpm-workbench', roots: ['packages/mcpm-workbench/src/ui'], allowed: [] },
  { name: 'famous-curator', roots: ['tools/famous-curator/ui'], allowed: [] },
];

function componentFileProblems(file: string): string[] {
  const own = basename(file, '.tsx');
  const flat = file.split(sep).includes('containers');
  const folder = flat || basename(dirname(file)) === own ? [] : [`move it into ${own}/`];
  const exported = parseOnlyProject.addSourceFileAtPath(file).getExportAssignment(() => true);
  return [...folder, ...(exported ? [] : ['no default export'])];
}

// A component file is a PascalCase `.tsx`; `main.tsx` and the like are not.
const componentFiles = (roots: readonly string[]) =>
  roots
    .flatMap((root) => walkFiles(root, ['.tsx']))
    .filter((file) => /^[A-Z]/.test(basename(file)) && !file.endsWith('.test.tsx'));

describe.each(SCOPES)('$name: a component has its folder', ({ roots, allowed }) => {
  const files = componentFiles(roots);
  expect(files.length).toBeGreaterThan(0);
  const listed = new Set(allowed);

  it.each(files.filter((f) => !listed.has(f)))('%s', (file) => {
    expect(
      componentFileProblems(file),
      'Put the component in <Name>/<Name>.tsx (npm run move-files) and `export default` it.',
    ).toEqual([]);
  });

  it.each(allowed)('%s still breaks the rule (fixed? drop its allowed row)', (file) => {
    expect(files).toContain(file);
    expect(componentFileProblems(file)).not.toEqual([]);
  });
});
