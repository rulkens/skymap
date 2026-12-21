/**
 * Renderer code keeps no module-level mutable state: no `let`, and no typed array, `ArrayBuffer`,
 * `Map`, `WeakMap` or `Set` at module scope. A scratch is a `scratch` resource, a cache a
 * `keyed` one, a one-off buffer a per-call local. Scope: every `*Renderer.ts`, every file calling
 * `createRenderer(`, every `render/` folder and the shared renderers; a literal table
 * (`new Float32Array([1, 2])`) is data and passes. The renderer helper folders (`src/utils/gpu/`
 * and kin) may memo-cache a value derived from its key (a WeakMap of bind groups or views), but
 * may not keep module scratch a caller fills: that memory is a declared resource of the renderer
 * (`stageVertices` once hid it). Allow-lists are shrink-only: a listed file must still offend.
 */
import { readFileSync } from 'node:fs';
import { Node, VariableDeclarationKind } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../helpers/conventions/walkFiles';

const FIELD_FOLDER = 'src/layers/milkyWay/field/';
const ALLOWLIST: ReadonlySet<string> = new Set();
const TYPED_ARRAYS = [
  'Float32Array',
  'Float64Array',
  'Uint32Array',
  'Int32Array',
  'Uint8Array',
  'Uint16Array',
  'ArrayBuffer',
];
const STATEFUL = new Set([...TYPED_ARRAYS, 'Map', 'WeakMap', 'Set']);
const BUFFER_WORD = new RegExp(`\\b(${TYPED_ARRAYS.join('|')})\\b`);

const HELPER_FOLDERS = [
  'src/utils/gpu/',
  'src/services/gpu/resources/',
  'packages/shared/src/services/gpu/',
];
// Staged and uploaded inside one call, never returned to a caller.
const HELPER_ALLOWLIST: ReadonlySet<string> = new Set([
  'src/utils/gpu/writeUniformBuffer.ts', // the struct image, written and uploaded in one call
  'src/utils/gpu/writeVertices.ts', // the interleave staging, written and uploaded in one call
]);

const sources = ['src', 'tools', 'packages/desktop/src', 'packages/shared/src']
  .flatMap((root) => walkFiles(root, ['.ts']))
  .filter((file) => !file.endsWith('.d.ts') && !file.includes('node_modules'));

const files = sources.filter(
  (file) =>
    file.endsWith('Renderer.ts') ||
    /\/render\//.test(file) ||
    file.startsWith('src/services/gpu/renderers/') ||
    readFileSync(file, 'utf8').includes('createRenderer('),
);

const helperFiles = sources.filter((file) => HELPER_FOLDERS.some((f) => file.startsWith(f)));

function declarations(file: string) {
  const sf = parseOnlyProject.addSourceFileAtPath(file);
  return sf.getVariableStatements().flatMap((statement) =>
    statement.getDeclarations().map((decl) => ({
      statement,
      decl,
      init: decl.getInitializer(),
    })),
  );
}

// `new Float32Array([1, 2, 3])` is a data table, not a scratch.
function isScratchArray(init: Node | undefined): boolean {
  return (
    init !== undefined &&
    Node.isNewExpression(init) &&
    TYPED_ARRAYS.includes(init.getExpression().getText()) &&
    !init.getArguments().some((arg) => Node.isArrayLiteralExpression(arg))
  );
}

function offences(file: string): string[] {
  return declarations(file).flatMap(({ statement, decl, init }) => {
    const stateful =
      init !== undefined &&
      Node.isNewExpression(init) &&
      STATEFUL.has(init.getExpression().getText()) &&
      !init.getArguments().some((arg) => Node.isArrayLiteralExpression(arg));
    const isLet = statement.getDeclarationKind() === VariableDeclarationKind.Let;
    return isLet || stateful ? [`${file}: ${decl.getName()}`] : [];
  });
}

// A Map or WeakMap holding typed arrays keeps scratch; one holding GPU objects is a memo.
function holdsBuffers(init: Node | undefined, declared: string | undefined): boolean {
  const mapValue = (types: readonly string[]) => BUFFER_WORD.test(types.at(-1) ?? '');
  if (declared !== undefined && /\b(Weak)?Map</.test(declared)) {
    const value = declared.slice(declared.indexOf(',') + 1);
    if (BUFFER_WORD.test(value)) return true;
  }
  return (
    init !== undefined &&
    Node.isNewExpression(init) &&
    ['Map', 'WeakMap'].includes(init.getExpression().getText()) &&
    mapValue(init.getTypeArguments().map((t) => t.getText()))
  );
}

function helperOffences(file: string): string[] {
  return declarations(file).flatMap(({ decl, init }) =>
    isScratchArray(init) || holdsBuffers(init, decl.getTypeNode()?.getText())
      ? [`${file}: ${decl.getName()}`]
      : [],
  );
}

describe('renderer code has no module-level mutable state', () => {
  expect(files.length).toBeGreaterThan(0);
  const inScope = files.filter((f) => !f.startsWith(FIELD_FOLDER) && !ALLOWLIST.has(f));

  it('no module-level let, typed array, ArrayBuffer, Map, WeakMap or Set', () => {
    const found = inScope.flatMap(offences);
    expect(found, found.join('\n')).toEqual([]);
  });

  it('renderer helper folders keep no module scratch (memo caches are fine)', () => {
    const found = helperFiles.filter((f) => !HELPER_ALLOWLIST.has(f)).flatMap(helperOffences);
    expect(found, found.join('\n')).toEqual([]);
    const stale = [...HELPER_ALLOWLIST].filter((f) => helperOffences(f).length === 0);
    expect(stale, `no longer offends, remove from HELPER_ALLOWLIST: ${stale.join(', ')}`).toEqual(
      [],
    );
  });
});
