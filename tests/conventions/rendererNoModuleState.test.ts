/**
 * Renderer code keeps no module-level mutable state: no `let`, and no `new Float32Array`,
 * `ArrayBuffer`, `Map`, `WeakMap` or `Set` at module scope. A scratch is a `scratch` resource, a
 * cache a `keyed` one, a one-off buffer a per-call local. Scope: every `*Renderer.ts`, every
 * file calling `createRenderer(`, every file under a `render/` folder and every file of the
 * shared renderers (`src/services/gpu/renderers/`); a literal table (`new Float32Array([1, 2])`) is data and passes. Empty allow-list apart
 * from the Milky Way field, which waits for its merge; a listed file must still break the rule.
 */
import { readFileSync } from 'node:fs';
import { Node, VariableDeclarationKind } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../helpers/conventions/walkFiles';

const FIELD_FOLDER = 'src/layers/milkyWay/field/';
const ALLOWLIST: ReadonlySet<string> = new Set();
const STATEFUL = new Set(['Float32Array', 'ArrayBuffer', 'Map', 'WeakMap', 'Set']);

const files = ['src', 'tools', 'packages/desktop/src']
  .flatMap((root) => walkFiles(root, ['.ts']))
  .filter((file) => !file.endsWith('.d.ts') && !file.includes('node_modules'))
  .filter(
    (file) =>
      file.endsWith('Renderer.ts') ||
      /\/render\//.test(file) ||
      file.startsWith('src/services/gpu/renderers/') ||
      readFileSync(file, 'utf8').includes('createRenderer('),
  );

function offences(file: string): string[] {
  const sf = parseOnlyProject.addSourceFileAtPath(file);
  return sf.getVariableStatements().flatMap((statement) =>
    statement.getDeclarations().flatMap((decl) => {
      const init = decl.getInitializer();
      // `new Float32Array([1, 2, 3])` is a data table, not a scratch.
      const stateful =
        init !== undefined &&
        Node.isNewExpression(init) &&
        STATEFUL.has(init.getExpression().getText()) &&
        !init.getArguments().some((arg) => Node.isArrayLiteralExpression(arg));
      const isLet = statement.getDeclarationKind() === VariableDeclarationKind.Let;
      return isLet || stateful ? [`${file}: ${decl.getName()}`] : [];
    }),
  );
}

describe('renderer code has no module-level mutable state', () => {
  expect(files.length).toBeGreaterThan(0);
  const inScope = files.filter((f) => !f.startsWith(FIELD_FOLDER) && !ALLOWLIST.has(f));

  it('no module-level let, Float32Array, ArrayBuffer, Map, WeakMap or Set', () => {
    const found = inScope.flatMap(offences);
    expect(found, found.join('\n')).toEqual([]);
  });
});
