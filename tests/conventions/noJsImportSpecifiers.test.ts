/**
 * Relative imports never name a `.js`, `.mjs` or `.cjs` file: every package resolves with Bundler
 * resolution, so the suffix is noise that a NodeNext habit keeps re-adding (the desktop package once
 * carried 179 of them). Only the `.js` family is banned:
 * `tools/` legitimately imports `.ts`-suffixed paths for the curator plugin.
 */
import { expect, it, vi } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../helpers/conventions/walkFiles';

const ROOTS = [
  'src',
  'packages/shared/src',
  'packages/shared/tests',
  'tools',
  'packages/mcpm-workbench',
  'packages/website/src',
  'packages/desktop/src',
  'packages/desktop/scripts',
  'packages/desktop/tests',
];
const SKIP = ['tools/stars-rs/target', 'tools/vendor-types', '/node_modules/'];
const JS_SUFFIX = /\.[cm]?js$/;

const files = ROOTS.flatMap((root) => walkFiles(root, ['.ts', '.tsx', '.cts', '.mts'])).filter(
  (file) => !SKIP.some((skip) => file.includes(skip)),
);

expect(files.length).toBeGreaterThan(0);

it('no relative import names a .js file: drop the suffix', () => {
  const offenders = files.flatMap((file) => {
    const sourceFile = parseOnlyProject.addSourceFileAtPath(file);
    return [...sourceFile.getImportDeclarations(), ...sourceFile.getExportDeclarations()]
      .filter((decl) => {
        const spec = decl.getModuleSpecifierValue();
        return spec?.startsWith('.') === true && JS_SUFFIX.test(spec);
      })
      .map(
        (decl) => `${file}:${decl.getStartLineNumber()} imports ${decl.getModuleSpecifierValue()}`,
      );
  });
  expect(offenders).toEqual([]);
});

// One `it` walks the whole tree, so the 5 s default is too tight on a slow CI runner.
vi.setConfig({ testTimeout: 30_000 });
