/**
 * A `*Renderer.ts` declares only its factory function at module level, imports aside: texture
 * and sampler descriptors, uniform sizes and derived spec tables each live in their role folder
 * (`render/textures|samplers|uniforms|pipelines/`), one per file. Empty allow-list apart from the
 * Milky Way field's renderer, which waits for its merge; a listed file must still break the rule.
 */
import { Node } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../helpers/conventions/walkFiles';

const ALLOWLIST: ReadonlySet<string> = new Set([
  'src/layers/milkyWay/field/render/createGalaxyFieldRenderer.ts',
]);

const files = ['src', 'tools', 'packages/desktop/src']
  .flatMap((root) => walkFiles(root, ['.ts']))
  .filter((file) => file.endsWith('Renderer.ts') && !file.endsWith('.d.ts'));

function strays(file: string): string[] {
  return parseOnlyProject
    .addSourceFileAtPath(file)
    .getStatements()
    .filter((s) => !Node.isImportDeclaration(s) && !Node.isFunctionDeclaration(s))
    .map((s) => s.getText().split('\n')[0]!);
}

describe('*Renderer.ts holds only its factory', () => {
  expect(files.length).toBeGreaterThan(0);

  it('no module-level statement besides imports and functions', () => {
    const offenders = files
      .filter((file) => !ALLOWLIST.has(file))
      .flatMap((file) => strays(file).map((line) => `${file}: ${line}`));
    expect(offenders, offenders.join('\n')).toEqual([]);
  });

  it('every allow-listed file still breaks the rule', () => {
    const stale = [...ALLOWLIST].filter(
      (file) => !files.includes(file) || strays(file).length === 0,
    );
    expect(stale).toEqual([]);
  });
});
