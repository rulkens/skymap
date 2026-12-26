/**
 * A `*Renderer.ts` factory ends in `return createRenderer(...)` and holds nothing else but `const`
 * derivations feeding it (a mesh the resources read): everything a renderer starts with (a LUT, a
 * font atlas, fixed uniform values) is a resource's initial contents, so no step runs after
 * creation and a renderer is its declaration. Empty allow-list.
 */
import { Node } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../helpers/conventions/walkFiles';

const files = ['src', 'tools', 'packages/desktop/src']
  .flatMap((root) => walkFiles(root, ['.ts']))
  .filter(
    (file) =>
      file.endsWith('Renderer.ts') &&
      !file.endsWith('.d.ts') &&
      !/\/(create|destroy)Renderer\.ts$/.test(file),
  );

function isSingleReturn(file: string): boolean {
  return parseOnlyProject
    .addSourceFileAtPath(file)
    .getFunctions()
    .every((fn) => {
      const body = fn.getBody();
      if (!body || !Node.isBlock(body)) return false;
      const statements = body.getStatements();
      const last = statements.at(-1);
      if (!last || !Node.isReturnStatement(last)) return false;
      if (
        !statements
          .slice(0, -1)
          .every((s) => Node.isVariableStatement(s) && s.getDeclarationKind() === 'const')
      )
        return false;
      const call = last.getExpression();
      return (
        call !== undefined &&
        Node.isCallExpression(call) &&
        call.getExpression().getText() === 'createRenderer'
      );
    });
}

describe('*Renderer.ts factory is one createRenderer call', () => {
  expect(files.length).toBeGreaterThan(0);

  it('every factory body is `return createRenderer(...)`', () => {
    expect(files.filter((file) => !isSingleReturn(file))).toEqual([]);
  });
});
