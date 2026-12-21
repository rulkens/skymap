/**
 * The folder IS the signature: every export of a `render/draw/` file is a `DrawFn`, `dispatch/` a
 * `DispatchFn`, `encode/` an `EncodeFn`, `jobs/` a `JobFn` (`src/@types/rendering/`), declared as
 * `export const f: Kind<Def, [...]> = (...) => ...` so the first two parameters can never drift
 * between renderers. Checks the written annotation, not the inferred shape. Empty allow-list.
 * A Layer or shared-renderer `render/` root holds only `*Renderer.ts`: every other file sits in a
 * role folder beside it (ROOT_ALLOWLIST: shrink-only; tools/ and src/utils/render are out of scope).
 */
import { existsSync, readdirSync } from 'node:fs';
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

const renderDirs = ['src', 'tools', 'packages/desktop/src'].flatMap((root) =>
  dirsNamed(root, 'render'),
);
// Files in a Layer `render/` root that predate the rule (src/layers/**, the shared renderers);
// each moves to the role folder it belongs to (or out of `render/`) and leaves this list.
const ROOT_ALLOWLIST: ReadonlySet<string> = new Set([
  'src/layers/asteroids/kepler/render/asteroidKeplerSolver.ts',
  'src/layers/blackHoles/lensing/render/skyCubemapTarget.ts',
  'src/layers/galaxyCatalog/pointSprites/render/buildPointInterleavedBuffer.ts',
  'src/layers/galaxyCatalog/pointSprites/render/buildPointInterleavedBuffer.worker.ts',
  'src/layers/milkyWay/cloud/render/milkyWayAggregateTarget.ts',
  'src/layers/milkyWay/cloud/render/milkyWayCamPosModel.ts',
  'src/layers/milkyWay/cloud/render/milkyWayInverseModelCached.ts',
  'src/layers/milkyWay/cloud/render/milkyWayModelCached.ts',
  'src/layers/milkyWay/cloud/render/milkyWayModelMatrix.ts',
  'src/layers/milkyWay/field/host/render/encodeFieldComposites.ts',
  'src/layers/milkyWay/field/render/fieldTargetRows.ts',
  'src/layers/starCatalog/octreeCut/render/starCatalogVisible.ts',
  'src/layers/starCatalog/octreeCut/render/starCutInputs.ts',
  'src/layers/starCatalog/octreeCut/render/starFocusRelCam.ts',
  'src/layers/starCatalog/octreeCut/render/starSourcesInBand.ts',
  'src/layers/starCatalog/resolvedStars/render/drawFlooredSpherePick.ts',
  'src/layers/starCatalog/survey/render/starAggregatesTarget.ts',
  'src/layers/stellarStreams/streaks/render/stellarStreamsHazeTarget.ts',
  'src/layers/structure/markers/render/createStructureMarkersPass.ts',
]);

/** Non-`*Renderer.ts` files directly in a Layer or shared-renderer `render/` folder. */
const rootStrays = (): string[] =>
  renderDirs
    .filter((dir) => dir.startsWith('src/layers/') || dir.startsWith('src/services/gpu/renderers/'))
    .flatMap((dir) =>
      readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.endsWith('Renderer.ts') && !e.name.startsWith('.'))
        .map((e) => join(dir, e.name)),
    );

const files = renderDirs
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

  it('a render/ root holds only *Renderer.ts', () => {
    const offenders = rootStrays().filter((f) => !ROOT_ALLOWLIST.has(f));
    expect(offenders, offenders.join('\n')).toEqual([]);
  });

  it('every ROOT_ALLOWLIST file still sits in a render/ root', () => {
    const stale = [...ROOT_ALLOWLIST].filter((f) => !rootStrays().includes(f));
    expect(stale, stale.join('\n')).toEqual([]);
  });
});
