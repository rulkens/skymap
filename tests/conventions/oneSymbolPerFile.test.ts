/**
 * oneSymbolPerFile — CLAUDE.md's per-file export shape, enforced structurally:
 * "every file in src/utils/ exports exactly one function" (the `@types/`
 * half of this rule, including each Layer's own and every tool's, is
 * `typeFilesAreDeclarations.test.ts`). A per-file AST convention like
 * this has no compiler check of its own — `tsc` is happy with ten functions
 * in one file — so it needs a sweep, same spirit as forbiddenPaths.test.ts.
 *
 * ### src/utils
 *
 * The invariant that actually protects filename===export navigability is
 * "AT MOST one function-shaped export": a util file exports its one function,
 * or — for a constants/type/class module — none. What's forbidden is a
 * SECOND function sharing the file, the split that makes the filename stop
 * predicting the symbol. A lone `export const N = 2`, a constants table, or
 * a class is a legitimate zero-function file and passes without an exception;
 * co-located `export const` sizing constants and `export type` input shapes
 * beside the one function are likewise fine. Only files that export MANY
 * functions (a barrel, an underscore-prefixed multi-helper) need exempting,
 * and that list (`utilsFunctionSweepFiles`) is verified empirically against
 * the current tree, not assumed.
 *
 * Enforcing "at most one" rather than "exactly one" is deliberate: the
 * alternative made every constants-only util (`export const N = …`) a
 * hand-maintained exception, so the list grew by one entry every time a
 * sibling constant was added — brittle churn that taught nothing. "At most
 * one function, and the one that exists matches the filename"
 * (filenameMatchesExport.test.ts) is the honest, self-maintaining encoding.
 *
 * What's counted is exported declarations that are function-shaped (a
 * `function` declaration, or a `const` initialised to an arrow/function
 * expression) — see `isFunctionShaped`.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { dirsNamed } from '../helpers/conventions/dirsNamed';
import { walkFiles } from '../helpers/conventions/walkFiles';
import { exportedDeclarations } from '../helpers/conventions/exportedDeclarations';
import { isFunctionShaped } from '../helpers/conventions/isFunctionShaped';
import { utilsFunctionSweepFiles } from '../helpers/conventions/utilsFunctionSweepFiles';

describe('src/utils: one exported function per file', () => {
  expect(utilsFunctionSweepFiles.length).toBeGreaterThan(0);

  it('every file exports at most one function', () => {
    const offenders = utilsFunctionSweepFiles.flatMap((file) => {
      const functionNames = [...exportedDeclarations(file).entries()]
        .filter(([, decls]) => decls.some(isFunctionShaped))
        .map(([name]) => name);
      return functionNames.length > 1 ? [`${file} exports ${functionNames.join(', ')}`] : [];
    });
    expect(offenders).toEqual([]);
  });
});

/**
 * Renderer frame/job/spec folders (docs/superpowers/conventions renderer folder shape): a file in
 * `render/draw|dispatch|jobs|pipelines|layouts|uniforms|samplers|textures/` exports exactly one symbol, named for the file.
 * Types go to `@types/`. The two allow-listed files are debt that only shrinks.
 */
const RENDER_SYMBOL_FOLDERS = [
  'draw',
  'dispatch',
  'encode',
  'jobs',
  'pipelines',
  'layouts',
  'uniforms',
  'samplers',
  'textures',
];
// Two uniform/sampler files that still hold a pair; split each, then drop its row.
const RENDER_SYMBOL_ALLOWLIST: ReadonlySet<string> = new Set([
  'src/layers/body/surfaceTiles/patch/render/samplers/surfaceTileSamplers.ts',
  'src/layers/flow/streamlines/render/uniforms/flowUniforms.ts',
]);

const renderSymbolFiles = ['src', 'packages/desktop/src']
  .flatMap((root) => dirsNamed(root, 'render'))
  .flatMap((render) => RENDER_SYMBOL_FOLDERS.map((role) => join(render, role)))
  .filter((dir) => existsSync(dir))
  .flatMap((dir) => walkFiles(dir, ['.ts']))
  .filter((file) => !RENDER_SYMBOL_ALLOWLIST.has(file));

describe('render/draw|dispatch|jobs|pipelines|layouts|uniforms|samplers|textures: one exported symbol per file', () => {
  it('every file exports exactly one symbol', () => {
    const offenders = renderSymbolFiles.flatMap((file) => {
      const names = [...exportedDeclarations(file).keys()];
      return names.length === 1 ? [] : [`${file} exports ${names.join(', ') || 'nothing'}`];
    });
    expect(offenders).toEqual([]);
  });
});
