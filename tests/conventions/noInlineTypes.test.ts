/**
 * CLAUDE.md: "types never live inline in implementation files", a `.tsx` component's own `Props`
 * the one exception. No compiler check enforces this, so it's a sweep, same ratchet idiom as
 * typeFilesAreDeclarations.test.ts: an entry must still exist and still violate, or be removed.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Node } from 'ts-morph';
import { describe, expect, it, vi } from 'vitest';
import { INLINE_TYPE_FILES } from '../helpers/conventions/inlineTypeFiles';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';

const SKIP_NAMES = new Set(['node_modules', '@types', 'types']);
const SKIP_PATHS = new Set([
  'tools/stars-rs/target',
  'tools/vendor-types',
  'packages/mcpm-workbench/tests',
]);

function sourceFilesUnder(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_NAMES.has(entry.name) || SKIP_PATHS.has(path)) continue;
      out.push(...sourceFilesUnder(path));
    } else if (/\.(tsx?|cts)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      if (entry.name.endsWith('.generated.ts')) continue;
      out.push(path);
    }
  }
  return out;
}

const files = [
  ...sourceFilesUnder('src'),
  ...sourceFilesUnder('packages/shared/src'),
  ...sourceFilesUnder('tools'),
  ...sourceFilesUnder('packages/mcpm-workbench'),
  ...sourceFilesUnder('packages/website/src'),
  ...sourceFilesUnder('packages/desktop/src'),
  ...sourceFilesUnder('packages/desktop/scripts'),
  ...sourceFilesUnder('packages/move-files/src'),
];
expect(files.length).toBeGreaterThan(0);

/** The first top-level `type`/`interface` other than a `.tsx` file's `*Props` (componentPropsName.test.ts names those). */
function inlineTypeLine(file: string): number | undefined {
  const sourceFile = parseOnlyProject.addSourceFileAtPath(file);
  const isTsx = file.endsWith('.tsx');
  return sourceFile
    .getStatements()
    .find((stmt) => {
      if (!Node.isTypeAliasDeclaration(stmt) && !Node.isInterfaceDeclaration(stmt)) return false;
      return !(isTsx && stmt.getName().endsWith('Props'));
    })
    ?.getStartLineNumber();
}

describe('no inline type/interface declarations outside a types home', () => {
  it('no file outside INLINE_TYPE_FILES declares one', () => {
    const offenders = files
      .filter((f) => !INLINE_TYPE_FILES.has(f))
      .flatMap((file) => {
        const line = inlineTypeLine(file);
        return line === undefined ? [] : [`${file}:${line} declares an inline type`];
      });
    expect(offenders).toEqual([]);
  });

  it('every INLINE_TYPE_FILES entry still exists and still declares one', () => {
    const stale = [...INLINE_TYPE_FILES].filter(
      (file) => !files.includes(file) || inlineTypeLine(file) === undefined,
    );
    expect(stale).toEqual([]);
  });
});

// One `it` walks the whole tree, so the 5 s default is too tight on a slow CI runner.
vi.setConfig({ testTimeout: 30_000 });
