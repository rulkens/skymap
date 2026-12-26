/**
 * Every relative import resolves to a file. `tsc` with skipLibCheck says nothing when a `.d.ts`
 * imports a path that does not exist: the type silently becomes `any` (six Def `.d.ts` files once
 * imported one folder too deep and went unchecked). Specifiers come from the AST, so import-looking
 * text in comments or test-fixture strings never counts.
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { tsSpecifiers } from '../helpers/conventions/tsSpecifiers';
import { walkFiles } from '../helpers/conventions/walkFiles';

const ROOTS = ['src', 'tools', 'tests', ...walkPackageDirs()];
const SKIP = ['tools/stars-rs/target', '/node_modules/'];
const SUFFIXES = ['', '.ts', '.tsx', '.d.ts', '.wesl', '.css', '/index.ts'];

function walkPackageDirs(): string[] {
  return ['packages/shared', 'packages/mcpm-workbench', 'packages/website', 'packages/desktop']
    .flatMap((pkg) => ['src', 'tests'].map((d) => `${pkg}/${d}`))
    .filter(existsSync);
}

function resolves(from: string, specifier: string): boolean {
  const base = resolve(dirname(from), specifier.replace(/\?.*$/, ''));
  const candidates = SUFFIXES.map((s) => base + s);
  // `./x.js` (NodeNext style) and `./x.ts` also name a declaration-only `./x.d.ts`.
  const stem = base.replace(/\.[cm]?[jt]s$/, '');
  if (stem !== base) candidates.push(`${stem}.ts`, `${stem}.tsx`, `${stem}.d.ts`);
  return candidates.some(existsSync);
}

const files = ROOTS.flatMap((root) => walkFiles(root, ['.ts', '.tsx', '.cts', '.mts'])).filter(
  (file) => !SKIP.some((skip) => file.includes(skip)),
);

expect(files.length).toBeGreaterThan(0);

it('no relative import names a missing file', { timeout: 60_000 }, () => {
  const offenders = files.flatMap((file) =>
    tsSpecifiers(file)
      .filter((spec) => spec.startsWith('.') && !resolves(file, spec))
      .map((spec) => `${file} imports ${spec}`),
  );
  expect(offenders).toEqual([]);
});
