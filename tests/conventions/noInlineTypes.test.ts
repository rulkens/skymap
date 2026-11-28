/**
 * CLAUDE.md: "types never live inline in implementation files", a `.tsx` component's own `Props`
 * the one exception. No compiler check enforces this, so it's a sweep, same ratchet idiom as
 * typeFilesAreDeclarations.test.ts: an entry must still exist and still violate, or be removed.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Node } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { INLINE_TYPE_FILES } from '../helpers/conventions/inlineTypeFiles';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';

const SKIP_NAMES = new Set(['node_modules', '@types', 'types']);
const SKIP_PATHS = new Set([
  'tools/stars-rs/target',
  'tools/vendor-types',
  'packages/mcpm-workbench/tests',
  'packages/eye-bench/tests',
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
  ...sourceFilesUnder('packages/eye-bench'),
  ...sourceFilesUnder('packages/website/src'),
  ...sourceFilesUnder('packages/desktop/src'),
  ...sourceFilesUnder('packages/desktop/scripts'),
  ...sourceFilesUnder('packages/move-files/src'),
];
expect(files.length).toBeGreaterThan(0);

/** A top-level `type`/`interface` other than a `.tsx` file's `*Props` (componentPropsName.test.ts names those). */
function hasInlineType(file: string): boolean {
  const sourceFile = parseOnlyProject.addSourceFileAtPath(file);
  const isTsx = file.endsWith('.tsx');
  return sourceFile.getStatements().some((stmt) => {
    if (!Node.isTypeAliasDeclaration(stmt) && !Node.isInterfaceDeclaration(stmt)) return false;
    return !(isTsx && stmt.getName().endsWith('Props'));
  });
}

describe('no inline type/interface declarations outside a types home', () => {
  it.each(files.filter((f) => !INLINE_TYPE_FILES.has(f)))('%s', (file) => {
    expect(hasInlineType(file)).toBe(false);
  });

  it.each([...INLINE_TYPE_FILES])('%s still declares an inline type', (file) => {
    expect(files).toContain(file);
    expect(hasInlineType(file)).toBe(true);
  });
});
