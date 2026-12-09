/**
 * noStoredRegimeFlag — spec §4/§11's grep criterion: `camera.base.frame` (a
 * `PoseFrame`) IS the regime, so a boolean shadowing it — `isSurfaceMode`,
 * `regimeEngaged`, whatever the name — would make an inconsistent pair
 * representable, exactly the mirror-state failure the arm table exists to
 * avoid. This is an import-graph / declaration scan (ts-morph, real AST
 * nodes), not a source-text grep, in the shape of `oneMpcSeam.test.ts`: a
 * substring search bans nothing a comment or a string literal couldn't dodge,
 * where a declaration scan catches every actual field/variable regardless of
 * where in the file it sits.
 */

import { describe, it, expect } from 'vitest';
import {
  Node,
  Project,
  SyntaxKind,
  type Expression,
  type PropertyDeclaration,
  type PropertySignature,
  type SourceFile,
  type VariableDeclaration,
} from 'ts-morph';
import { readFileSync } from 'node:fs';
import { parseOnlyProject } from '../../../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../../../helpers/conventions/walkFiles';

const NAME_PATTERN = /surface|regime|engaged/i;
// Exact boolean-shaped type text only: a narrowing like `true` or `false`
// (e.g. `readonly frame: false` inside a discriminated union) is still a
// stored regime bit if it carries this name, so both literal arms count
// alongside the general `boolean`.
const BOOLEAN_TYPE_TEXTS = new Set(['boolean', 'true', 'false']);

const SWEPT_DIRS: readonly string[] = [
  'src/state',
  'src/services/engine/camera',
  'src/@types/camera',
  'src/layers',
];

const FILES: readonly string[] = SWEPT_DIRS.flatMap((dir) => walkFiles(dir, ['.ts', '.d.ts']));

// Allow-list: pre-existing declarations the sweep's name pattern would catch
// that are NOT a regime flag. Each entry names why it is not the thing §4
// forbids. The widening point a future false-positive should use instead of
// loosening NAME_PATTERN or BOOLEAN_TYPE_TEXTS.
const ALLOW_LIST: ReadonlySet<string> = new Set([
  // `engaged` is the tile stream's own per-body readout, not a camera regime.
  'src/layers/body/surfaceTiles/debug/@types/SurfaceTileDebugSnapshot.d.ts',
]);

type NamedDeclaration = VariableDeclaration | PropertySignature | PropertyDeclaration;

function namedDeclarations(sourceFile: SourceFile): readonly NamedDeclaration[] {
  return [
    ...sourceFile.getDescendantsOfKind(SyntaxKind.VariableDeclaration),
    ...sourceFile.getDescendantsOfKind(SyntaxKind.PropertySignature),
    ...sourceFile.getDescendantsOfKind(SyntaxKind.PropertyDeclaration),
  ];
}

// Parse-only, as in the sibling sweeps: a type checker over the whole sweep made this test 8 s.
// An annotation-less name hit whose initializer could be boolean (`const engaged = a > b`,
// `const engaged = isEngaged(x)`) needs the checker, so only those declarations are resolved,
// on one lazily-built project.
const NEVER_BOOLEAN_INITIALIZERS: ReadonlySet<SyntaxKind> = new Set([
  SyntaxKind.NumericLiteral,
  SyntaxKind.StringLiteral,
  SyntaxKind.NoSubstitutionTemplateLiteral,
  SyntaxKind.TemplateExpression,
  SyntaxKind.ObjectLiteralExpression,
  SyntaxKind.ArrayLiteralExpression,
  SyntaxKind.ArrowFunction,
  SyntaxKind.FunctionExpression,
  SyntaxKind.ClassExpression,
  SyntaxKind.NewExpression,
]);

// `false as const` is still the literal `false`, so look through the assertion at what it wraps.
function unwrapped(expr: Expression): Expression {
  return Node.isAsExpression(expr) || Node.isSatisfiesExpression(expr)
    ? unwrapped(expr.getExpression())
    : expr;
}

function mightBeUnannotatedBoolean(decl: NamedDeclaration): boolean {
  if (decl.getTypeNode() !== undefined) return false;
  const init = decl.getInitializer();
  // `for (const engaged of xs)` is the one declaration typed by something other than an initializer.
  if (init === undefined) return Node.isForOfStatement(decl.getParent()?.getParent());
  if (Node.isVariableDeclaration(decl) && !Node.isIdentifier(decl.getNameNode())) return false;
  return !NEVER_BOOLEAN_INITIALIZERS.has(unwrapped(init).getKind());
}

let resolvingProject: Project | undefined;
function resolvedTypeText(file: string, decl: NamedDeclaration): string {
  resolvingProject ??= new Project({ useInMemoryFileSystem: false });
  const sourceFile = resolvingProject.addSourceFileAtPath(file);
  const twin = namedDeclarations(sourceFile).find((d) => d.getStart() === decl.getStart());
  return twin!.getType().getText();
}

function regimeBooleanOffenders(file: string): string[] {
  // A declaration NAME the pattern matches is text in the file, so a file whose
  // text misses it cannot hit, and parsing it is the sweep's whole cost.
  if (!NAME_PATTERN.test(readFileSync(file, 'utf8'))) return [];

  return namedDeclarations(parseOnlyProject.addSourceFileAtPath(file))
    .filter((decl) => NAME_PATTERN.test(decl.getName()))
    .filter((decl) => {
      const typeNode = decl.getTypeNode();
      if (typeNode !== undefined) return BOOLEAN_TYPE_TEXTS.has(typeNode.getText());
      return (
        mightBeUnannotatedBoolean(decl) && BOOLEAN_TYPE_TEXTS.has(resolvedTypeText(file, decl))
      );
    })
    .map((decl) => `${file}:${decl.getStartLineNumber()} ${decl.getName()}`);
}

describe('no stored regime flag: camera.base.frame is the only discriminant', () => {
  it('the sweep found real files across every swept directory', () => {
    // Loud-failure guard: a typo'd dir name returns [] silently and the sweep below
    // vacuously passes — see oneMpcSeam.test.ts for the same shape of check.
    expect(FILES.length).toBeGreaterThan(20);
  });

  it('no file declares a surface/regime/engaged boolean', { timeout: 30_000 }, () => {
    const offenders = FILES.filter((f) => !ALLOW_LIST.has(f)).flatMap(regimeBooleanOffenders);
    expect(offenders).toEqual([]);
  });
});
