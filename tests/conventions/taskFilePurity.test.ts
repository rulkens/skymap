/**
 * A `*.task.ts` runs in a worker (or inline under Node), so it may touch no DOM, GPU, React or
 * store module. The worker has no `document`/`window`, and a store import would drag the main
 * bundle's module state into a second copy. A task file only re-exports its implementation, so
 * the sweep follows relative imports transitively. The negative cases keep it from passing blind.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { Node } from 'ts-morph';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';

const SRC_DIR = fileURLToPath(new URL('../../src/', import.meta.url));
const BANNED_MODULE =
  /^(react|react-dom|react-redux|redux-saga|@reduxjs\/.*)(\/|$)|\/(store|state|components|hooks)\/|services\/gpu\//;
const BANNED_GLOBALS = new Set(['document', 'window', 'GPUDevice']);

const isPropertyName = (id: Node): boolean => {
  const parent = id.getParent();
  return Node.isPropertyAccessExpression(parent) && parent.getNameNode() === id;
};

function violationsIn(path: string, text: string): string[] {
  const file = parseOnlyProject.createSourceFile(path, text, { overwrite: true });
  const imports = file
    .getImportDeclarations()
    .map((d) => d.getModuleSpecifierValue())
    .filter((m) => BANNED_MODULE.test(m))
    .map((m) => `imports ${m}`);
  const globals = file
    .getDescendants()
    .filter(Node.isIdentifier)
    .filter((id) => BANNED_GLOBALS.has(id.getText()))
    .filter((id) => !isPropertyName(id))
    .map((id) => `references ${id.getText()}`);
  return [...imports, ...globals].map((v) => `${path}: ${v}`);
}

const taskFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? taskFiles(`${dir}${e.name}/`)
      : e.name.endsWith('.task.ts')
        ? [`${dir}${e.name}`]
        : [],
  );

type Source = { readonly path: string; readonly text: string };
type Reader = (base: string) => Source | undefined;

/** Every file reachable from `entry` through relative imports and re-exports, entry included. */
function reachable(entry: Source, read: Reader): Source[] {
  const seen = new Map<string, Source>();
  const visit = (src: Source): void => {
    if (seen.has(src.path)) return;
    seen.set(src.path, src);
    const file = parseOnlyProject.createSourceFile(src.path, src.text, { overwrite: true });
    for (const d of [...file.getImportDeclarations(), ...file.getExportDeclarations()]) {
      const m = d.getModuleSpecifierValue();
      const next = m?.startsWith('.') ? read(resolve(dirname(src.path), m)) : undefined;
      if (next !== undefined) visit(next);
    }
  };
  visit(entry);
  return [...seen.values()];
}

const readFromDisk: Reader = (base) => {
  const path = [base, `${base}.ts`, `${base}.tsx`].find(
    (p) => existsSync(p) && statSync(p).isFile(),
  );
  return path === undefined ? undefined : { path, text: readFileSync(path, 'utf8') };
};

const offencesFrom = (entry: Source, read: Reader): string[] =>
  reachable(entry, read).flatMap((r) => violationsIn(r.path, r.text));

it('no *.task.ts imports a DOM, GPU, React or store module', () => {
  const files = taskFiles(SRC_DIR);
  expect(files.length).toBeGreaterThan(0);
  const offenders = files.flatMap((f) =>
    offencesFrom({ path: f, text: readFileSync(f, 'utf8') }, readFromDisk),
  );
  expect(offenders).toEqual([]);

  // Negative case: the detector flags what it exists to catch.
  const fixture = [
    "import { useState } from 'react';",
    "import { store } from '../../store/createAppStore';",
    'export const x = document.title;',
  ].join('\n');
  expect(violationsIn('fixture.task.ts', fixture)).toEqual([
    'fixture.task.ts: imports react',
    'fixture.task.ts: imports ../../store/createAppStore',
    'fixture.task.ts: references document',
  ]);
});

it('follows imports: an offence one file deep is found from the task entry', () => {
  const files: Record<string, string> = {
    '/x/impl.ts': 'export const t = () => new GPUDevice();',
    '/x/deep.ts': "import { useState } from 'react';\nexport const d = 1;",
  };
  const read: Reader = (base) => {
    const path = [base, `${base}.ts`].find((p) => p in files);
    return path === undefined ? undefined : { path, text: files[path] as string };
  };
  const entry: Source = {
    path: '/x/a.task.ts',
    text: "export { t } from './impl';\nimport './deep';",
  };
  expect(offencesFrom(entry, read).sort()).toEqual([
    '/x/deep.ts: imports react',
    '/x/impl.ts: references GPUDevice',
  ]);
});
