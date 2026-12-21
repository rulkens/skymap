/**
 * A `*.task.ts` runs in a worker (or inline under Node), so it may touch no DOM, GPU, React or
 * store module. The worker has no `document`/`window`, and a store import would drag the main
 * bundle's module state into a second copy. The negative case keeps the sweep from passing blind.
 */
import { readdirSync, readFileSync } from 'node:fs';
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

it('no *.task.ts imports a DOM, GPU, React or store module', () => {
  const files = taskFiles(SRC_DIR);
  expect(files.length).toBeGreaterThan(0);
  const offenders = files.flatMap((f) => violationsIn(f, readFileSync(f, 'utf8')));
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
