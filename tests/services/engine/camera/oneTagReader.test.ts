/**
 * oneTagReader — spec §2/§3's structural gate: `PoseFrame`'s spelling (the bare
 * `'absolute'` string, the `{ body }` object) is vocabulary, not a branch.
 * Outside `arms/`, ask `cameraArmKindOf` / `isWorldArm` / `hostOf` / `frameKey`.
 * A declaration scan (ts-morph, real AST nodes) rather than a source-text grep,
 * per `conventions/testing.md`: a substring search bans nothing a comment or a
 * string literal couldn't dodge, and would trip on the unrelated `.frame.hostId`
 * of the render slabs.
 */

import { describe, it, expect, vi } from 'vitest';
import { Project, SyntaxKind, Node, type BinaryExpression } from 'ts-morph';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SWEPT_DIRS: readonly string[] = [
  'src/state',
  'src/services/engine/camera',
  'src/services/engine/frame',
  'src/services/engine/helpers',
  'src/services/engine/animation',
  'src/utils/camera',
  'src/components/DebugPanel',
  'src/layers',
];

// `.d.ts` excluded: a type literal `'absolute'` is a declaration of the
// vocabulary, not a branch on it.
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return walk(p);
    if (p.endsWith('.d.ts')) return [];
    return p.endsWith('.ts') || p.endsWith('.tsx') ? [p] : [];
  });
}

// The allow-list is a DIRECTORY, not a file list: a new row file needs no edit
// here, while any file outside the vocabulary's own folder needs a justified
// one — which is the whole point of the ratchet.
const VOCABULARY_DIR = 'src/services/engine/camera/arms/';

const FILES: readonly string[] = SWEPT_DIRS.flatMap(walk).filter(
  (f) => !f.startsWith(VOCABULARY_DIR),
);

const project = new Project({ useInMemoryFileSystem: false });

// `frame`, `current.frame`, `evaluated.frame` — the tag however it is reached.
function readsTheFrame(node: Node): boolean {
  return /(?:^|\.)frame$/.test(node.getText());
}

function asksCameraArmKindOf(node: Node): boolean {
  return Node.isCallExpression(node) && node.getExpression().getText() === 'cameraArmKindOf';
}

// `cameraArmKindOf(x) === 'absolute'` compares the vocabulary's ANSWER, a `CameraArmKind`,
// not the frame's spelling — the table is keyed by that kind, so branching on it
// is the sanctioned route and stays legal outside `arms/`.
function comparesTheTag(node: BinaryExpression): boolean {
  const op = node.getOperatorToken().getKind();
  if (op !== SyntaxKind.EqualsEqualsEqualsToken && op !== SyntaxKind.ExclamationEqualsEqualsToken) {
    return false;
  }
  const sides = [node.getLeft(), node.getRight()];
  // `typeof frame === 'string'` is the world-arm test spelled raw: it reads the
  // two-arm encoding without naming `'absolute'` at all.
  const typeofFrame = sides.some(
    (s) => Node.isTypeOfExpression(s) && readsTheFrame(s.getExpression()),
  );
  if (typeofFrame && sides.some((s) => Node.isStringLiteral(s) && s.getLiteralValue() === 'string'))
    return true;
  if (!sides.some((s) => Node.isStringLiteral(s) && s.getLiteralValue() === 'absolute'))
    return false;
  return !sides.some(asksCameraArmKindOf);
}

// `switch (frame) { case 'absolute': }` is the most natural spelling of a
// three-arm branch, and the `===` scan above cannot see it.
function switchesOnTheTag(node: Node): boolean {
  if (!Node.isCaseClause(node)) return false;
  const label = node.getExpression();
  if (!Node.isStringLiteral(label) || label.getLiteralValue() !== 'absolute') return false;
  const switched = node.getFirstAncestorByKind(SyntaxKind.SwitchStatement)?.getExpression();
  return switched === undefined || !asksCameraArmKindOf(switched);
}

function tagComparisons(file: string): string[] {
  const sourceFile = project.addSourceFileAtPath(file);
  return [
    ...sourceFile.getDescendantsOfKind(SyntaxKind.BinaryExpression).filter(comparesTheTag),
    ...sourceFile.getDescendantsOfKind(SyntaxKind.CaseClause).filter(switchesOnTheTag),
  ].map((node) => `${file}:${node.getStartLineNumber()} ${node.getText()}`);
}

function frameBodyReads(file: string): string[] {
  const sourceFile = project.addSourceFileAtPath(file);
  return [
    ...sourceFile
      .getDescendantsOfKind(SyntaxKind.PropertyAccessExpression)
      // `body` EXACTLY: `view.slab.frame.hostId` is the render slab's frame, a
      // different type with ~30 legitimate sites under `frame/passes/`, and a
      // suffix match would turn this gate into noise on day one.
      .filter((node) => node.getName() === 'body')
      .filter((node) => {
        const target = node.getExpression();
        if (Node.isPropertyAccessExpression(target)) return target.getName() === 'frame';
        return Node.isIdentifier(target) && target.getText() === 'frame';
      }),
    // `const { body } = frame` is the same read, one destructuring away.
    ...sourceFile.getDescendantsOfKind(SyntaxKind.BindingElement).filter((node) => {
      if (node.getName() !== 'body') return false;
      const init = node.getFirstAncestorByKind(SyntaxKind.VariableDeclaration)?.getInitializer();
      return init !== undefined && readsTheFrame(init);
    }),
  ].map((node) => `${file}:${node.getStartLineNumber()} ${node.getText()}`);
}

describe('the arm vocabulary is the only reader of the frame tag', () => {
  it('the sweep found real files in every swept directory', () => {
    // Loud-failure guard: a typo'd dir returns [] and every it.each below
    // passes vacuously — same shape as noStoredRegimeFlag/oneMpcSeam.
    expect(FILES.length).toBeGreaterThan(20);
    for (const dir of SWEPT_DIRS) {
      expect(FILES.filter((f) => f.startsWith(`${dir}/`)).length).toBeGreaterThan(0);
    }
  });

  it('no file branches on a raw PoseFrame tag', () => {
    const offenders = FILES.flatMap(tagComparisons);
    expect(offenders).toEqual([]);
  });

  it('no file reads .frame.body', () => {
    const offenders = FILES.flatMap(frameBodyReads);
    expect(offenders).toEqual([]);
  });
});

// One `it` walks the whole tree, so the 5 s default is too tight on a slow CI runner.
vi.setConfig({ testTimeout: 30_000 });
