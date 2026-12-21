/**
 * The folder IS the signature: every export of a `render/draw/` file is a `DrawFn`, `dispatch/` a
 * `DispatchFn`, `encode/` an `EncodeFn`, `jobs/` a `JobFn` (`src/@types/rendering/`), declared as
 * `export const f: Kind<Def, [...]> = (...) => ...` so the first two parameters can never drift
 * between renderers. Checks the written annotation, not the inferred shape. Empty allow-list.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Node } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { dirsNamed } from '../helpers/conventions/dirsNamed';
import { exportedDeclarations } from '../helpers/conventions/exportedDeclarations';
import { walkFiles } from '../helpers/conventions/walkFiles';

const KIND_OF_FOLDER: Readonly<Record<string, string>> = {
  draw: 'DrawFn',
  dispatch: 'DispatchFn',
  encode: 'EncodeFn',
  jobs: 'JobFn',
};
const ALLOWLIST: ReadonlySet<string> = new Set();

const files = ['src', 'tools', 'packages/desktop/src']
  .flatMap((root) => dirsNamed(root, 'render'))
  .flatMap((render) =>
    Object.keys(KIND_OF_FOLDER).flatMap((role) => {
      const dir = join(render, role);
      return existsSync(dir) ? walkFiles(dir, ['.ts']).map((file) => ({ file, role })) : [];
    }),
  )
  .filter(({ file }) => !ALLOWLIST.has(file));

/** The annotation's type name when `node` is `const x: Name<...> = ...`, else undefined. */
function annotatedKind(node: Node): string | undefined {
  if (!Node.isVariableDeclaration(node)) return undefined;
  const annotation = node.getTypeNode();
  return annotation && Node.isTypeReference(annotation)
    ? annotation.getTypeName().getText()
    : undefined;
}

describe('render/draw|dispatch|encode|jobs: every export is typed by its folder kind', () => {
  expect(files.length).toBeGreaterThan(0);

  it('each export is annotated DrawFn / DispatchFn / EncodeFn / JobFn', () => {
    const offenders = files.flatMap(({ file, role }) =>
      [...exportedDeclarations(file)].flatMap(([name, decls]) =>
        decls.every((d) => annotatedKind(d) === KIND_OF_FOLDER[role])
          ? []
          : [
              `${file}: \`${name}\` must be \`export const ${name}: ${KIND_OF_FOLDER[role]}<...> = ...\``,
            ],
      ),
    );
    expect(offenders, offenders.join('\n')).toEqual([]);
  });
});
