/**
 * ADR 0018: a renderer declares its pipelines as data (`pipelines`, one spec per file in
 * `render/pipelines/`) and a draw receives them as `ready.pipelines.<key>`; nothing compiles or
 * fetches a pipeline inline. Rules, per file:
 *  1. no `pipeline(` / `renderPipeline(` / `computePipeline(` / `computePipelineOf(` /
 *     `device.createRenderPipeline*` / `createComputePipeline*` call (`render/jobs/` exempt: a job may await `r.pipelines.*`);
 *  2. no `pipelineSpecs` property;
 *  3. no pipeline-spec object literal (`vertex` / `fragment` / `compute` holding an object literal);
 *  4. (every file that calls `createRenderer(` or is named `*Renderer.ts`) built as
 *     `createRenderer(device, rendererDef({...}))`, `pipelines:` an object literal whose every entry
 *     is an identifier or call rooted in an import from a `/pipelines/` module (a call or
 *     identifier as the whole `pipelines` value is a violation; `cond ? spec() : undefined` is a
 *     capability half and passes when its other branch does).
 * Scope: every file calling `createRenderer(`, every `*Renderer.ts`, and every file under any
 * `render/draw|dispatch|jobs|encode/` folder.
 * A ratchet like noInlineTypes.test.ts: an allowlisted file must still break its rules, or go.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Node, SyntaxKind, type SourceFile } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';

// Empty: every renderer declares its pipelines as data. A new entry is a regression to justify.
const ALLOWLIST = new Set<string>();

const PIPELINE_CALLS = new Set([
  'pipeline',
  'renderPipeline',
  'computePipeline',
  'computePipelineOf',
]);
const SPEC_STAGES = new Set(['vertex', 'fragment', 'compute']);

function sourceFilesUnder(root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === 'node_modules' ||
        entry.name === '@types' ||
        path === 'tools/stars-rs/target'
      )
        continue;
      out.push(...sourceFilesUnder(path));
    } else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(path);
  }
  return out;
}

// createRenderer / destroyRenderer are the machinery, not renderers.
const MACHINERY = new Set([
  'src/services/gpu/createRenderer.ts',
  'src/services/gpu/destroyRenderer.ts',
]);
const files = [...sourceFilesUnder('src'), ...sourceFilesUnder('tools')].filter(
  (f) =>
    !MACHINERY.has(f) &&
    (f.endsWith('Renderer.ts') ||
      /\/render\/(draw|dispatch|jobs|encode)\//.test(f) ||
      readFileSync(f, 'utf8').includes('createRenderer(')),
);
expect(files.length).toBeGreaterThan(0);

/** `a.b.c(...)` and `a(...)` both root at `a`; anything else has no root identifier. */
function rootIdentifier(node: Node): string | undefined {
  let n: Node = node;
  for (;;) {
    if (Node.isIdentifier(n)) return n.getText();
    if (Node.isCallExpression(n)) n = n.getExpression();
    else if (Node.isPropertyAccessExpression(n)) n = n.getExpression();
    else return undefined;
  }
}

function callBreaksRule1(call: Node): boolean {
  if (!Node.isCallExpression(call)) return false;
  const callee = call.getExpression();
  if (Node.isIdentifier(callee)) return PIPELINE_CALLS.has(callee.getText());
  return (
    Node.isPropertyAccessExpression(callee) &&
    /^create(Render|Compute)Pipeline/.test(callee.getName())
  );
}

function rendererBreaksRule4(sf: SourceFile): boolean {
  const pipelineImports = new Set<string>();
  for (const imp of sf.getImportDeclarations()) {
    if (!imp.getModuleSpecifierValue().includes('/pipelines/')) continue;
    for (const n of imp.getNamedImports())
      pipelineImports.add((n.getAliasNode() ?? n.getNameNode()).getText());
    const def = imp.getDefaultImport();
    if (def) pipelineImports.add(def.getText());
  }
  const creates = sf
    .getDescendantsOfKind(SyntaxKind.CallExpression)
    .filter((c) => Node.isCallExpression(c) && c.getExpression().getText() === 'createRenderer');
  const builtRight =
    creates.length > 0 &&
    creates.every((c) => {
      if (!Node.isCallExpression(c)) return false;
      const def = c.getArguments()[1];
      return (
        def !== undefined &&
        Node.isCallExpression(def) &&
        def.getExpression().getText() === 'rendererDef'
      );
    });
  if (!builtRight) return true;
  const entryOk = (v: Node | undefined): boolean => {
    if (!v) return false;
    if (Node.isConditionalExpression(v)) {
      const [t, f] = [v.getWhenTrue(), v.getWhenFalse()];
      const isUndefined = (n: Node) => n.getText() === 'undefined';
      return (isUndefined(f) && entryOk(t)) || (isUndefined(t) && entryOk(f));
    }
    const root = rootIdentifier(v);
    return root !== undefined && pipelineImports.has(root);
  };
  return sf.getDescendants().some((n) => {
    if (!Node.isPropertyAssignment(n) || n.getName() !== 'pipelines') return false;
    // Only the def's own key: `pipelines: x` is also an ordinary argument name elsewhere.
    const owner = n.getParent().getParent();
    if (
      !owner ||
      !Node.isCallExpression(owner) ||
      owner.getExpression().getText() !== 'rendererDef'
    )
      return false;
    const value = n.getInitializer();
    if (!value || !Node.isObjectLiteralExpression(value)) return true; // a call or identifier hides the entries
    return value.getProperties().some((p) => {
      if (Node.isShorthandPropertyAssignment(p)) return !pipelineImports.has(p.getName());
      return !Node.isPropertyAssignment(p) || !entryOk(p.getInitializer());
    });
  });
}

/** Sorted rule numbers a file breaks. */
function brokenRules(file: string): number[] {
  const sf = parseOnlyProject.addSourceFileAtPath(file);
  const broken = new Set<number>();
  const isJob = file.includes('/render/jobs/');
  for (const node of sf.getDescendants()) {
    if (!isJob && callBreaksRule1(node)) broken.add(1);
    if (
      (Node.isPropertyAssignment(node) ||
        Node.isShorthandPropertyAssignment(node) ||
        Node.isPropertySignature(node)) &&
      node.getName() === 'pipelineSpecs'
    )
      broken.add(2);
    if (
      Node.isPropertyAssignment(node) &&
      SPEC_STAGES.has(node.getName()) &&
      Node.isObjectLiteralExpression(node.getInitializer() ?? node)
    )
      broken.add(3);
  }
  if (
    (file.endsWith('Renderer.ts') || sf.getFullText().includes('createRenderer(')) &&
    rendererBreaksRule4(sf)
  )
    broken.add(4);
  return [...broken].sort();
}

const actual = new Map(files.map((f) => [f, brokenRules(f)] as const));

describe('renderers declare their pipelines as data', () => {
  it('no file outside the allowlist breaks a rule', () => {
    const offenders = [...actual]
      .filter(([f, rules]) => rules.length > 0 && !ALLOWLIST.has(f))
      .map(([f, rules]) => `${f} // rules ${rules.join(',')}`);
    expect(offenders).toEqual([]);
  });

  it('every allowlisted file still exists and still breaks a rule', () => {
    const stale = [...ALLOWLIST].filter((f) => !actual.has(f) || actual.get(f)!.length === 0);
    expect(stale).toEqual([]);
  });
});
