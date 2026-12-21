/**
 * ADR 0018: a renderer declares its pipelines as data (`specs`, one spec per file in
 * `render/pipelines/`) and a draw receives them as `ready.pipelines.<key>`; nothing compiles or
 * fetches a pipeline inline. Rules, per file:
 *  1. no `pipeline(` / `renderPipeline(` / `computePipeline(` / `computePipelineOf(` /
 *     `device.createRenderPipeline*` / `createComputePipeline*` call (`render/jobs/` exempt: a job may await `r.specs.*`);
 *  2. no `pipelineSpecs` property;
 *  3. no pipeline-spec object literal (`vertex` / `fragment` / `compute` holding an object literal);
 *  4. (`*Renderer.ts` only) built as `createRenderer(device, rendererDef({...}))`, every `specs:`
 *     entry an identifier or call rooted in an import from a `/pipelines/` module.
 * Scope: every `*Renderer.ts` plus every file under `render/draw/` and `render/dispatch/`.
 * A ratchet like noInlineTypes.test.ts: an allowlisted file must still break its rules, or go.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Node, SyntaxKind, type SourceFile } from 'ts-morph';
import { describe, expect, it } from 'vitest';
import { parseOnlyProject } from '../helpers/conventions/parseOnlyProject';

// Wave 2 of plan Task 21 empties this list; wave 3 deletes it.
const ALLOWLIST = new Set([
  'src/layers/asteroids/points/render/asteroidPointRenderer.ts', // rules 1,2,4
  'src/layers/blackHoles/lensing/render/blackHoleLensingRenderer.ts', // rules 1,2,4
  'src/layers/body/atmosphere/render/aerialPerspectiveRenderer.ts', // rules 1,2,4
  'src/layers/body/atmosphere/render/atmosphereShellRenderer.ts', // rules 1,2,4
  'src/layers/body/clouds/render/cloudShellRenderer.ts', // rules 1,2,4
  'src/layers/body/rings/render/ringRenderer.ts', // rules 1,2,4
  'src/layers/body/spheres/render/planetRenderer.ts', // rules 1,2,4
  'src/layers/body/spheres/render/texturedBodyRenderer.ts', // rules 1,2,4
  'src/layers/body/surfaceTiles/patch/render/surfaceTileRenderer.ts', // rules 1,2,4
  'src/layers/body/terrainPick/render/terrainPickMarkerRenderer.ts', // rules 1,2,4
  'src/layers/constellations/figures/render/constellationRenderer.ts', // rules 1,2,4
  'src/layers/cosmicHorizon/horizon/render/horizonShellRenderer.ts', // rules 1,2,4
  'src/layers/cosmicWebFilaments/filaments/render/filamentRenderer.ts', // rules 1,2,4
  'src/layers/flow/streamlines/render/flowFieldRenderer.ts', // rules 1,2,3,4
  'src/layers/galaxyCatalog/disks/procedural/render/proceduralDiskRenderer.ts', // rules 1,2,4
  'src/layers/galaxyCatalog/disks/quad/render/instancedQuadRenderer.ts', // rules 1,2,4
  'src/layers/galaxyCatalog/disks/textured/render/texturedDiskRenderer.ts', // rules 2,4
  'src/layers/galaxyCatalog/pointSprites/render/galaxyPickRenderer.ts', // rules 1,2,4
  'src/layers/galaxyCatalog/pointSprites/render/galaxyPointRenderer.ts', // rules 1,2,4
  'src/layers/lightTime/spheres/render/lightTimeSpheresRenderer.ts', // rules 1,2,4
  'src/layers/localBubble/shell/render/localBubbleRenderer.ts', // rules 1,4
  'src/layers/milkyWay/cloud/render/milkyWayCloudRenderer.ts', // rules 1,2,4
  'src/layers/milkyWay/field/render/createGalaxyFieldRenderer.ts', // rules 1,2,4
  'src/layers/milkyWay/picking/render/milkyWayPickRenderer.ts', // rules 1,2,4
  'src/layers/satellites/points/render/satellitePointRenderer.ts', // rules 1,2,4
  'src/layers/starCatalog/resolvedStars/render/starRenderer.ts', // rules 1,2,4
  'src/layers/starCatalog/seededStars/render/starPointRenderer.ts', // rules 1,2,4
  'src/layers/starCatalog/survey/render/starCatalogPickRenderer.ts', // rules 1,2,4
  'src/layers/starCatalog/survey/render/starCatalogRenderer.ts', // rules 1,2,4
  'src/layers/stellarStreams/streaks/render/stellarStreamsRenderer.ts', // rules 1,2,4
  'src/layers/stellarStreams/streaks/render/stellarStreamsRibbonPickRenderer.ts', // rules 1,2,4
  'src/layers/structure/markers/render/structureMarkerRenderer.ts', // rules 1,2,4
  'src/layers/zoneOfAvoidance/shell/render/zoneOfAvoidanceRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/bodies/bodyGlintRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/bodies/bodyPickRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/bodies/meshBodyRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/bodies/orbitTrailRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/bodies/sampledTrailRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/cubeFaceBlit/cubeFaceBlitRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/devTools/debugLineRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/domeResample/domeResampleRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/labels/labelPickRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/labels/labelRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/labels3d/label3DRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/letterbox/letterboxRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/occlusionMask/occlusionMaskRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/selectionRing/selectionRingRenderer.ts', // rules 1,2,4
  'src/services/gpu/renderers/volumeField/volumeFieldRenderer.ts', // rules 1,2,4
  'tools/scene-workbench/src/render/lidarPointRenderer.ts', // rules 1,3,4
  'tools/scene-workbench/src/render/outlineOverlayRenderer.ts', // rules 1,4
  'tools/scene-workbench/src/render/splatRenderer.ts', // rules 1,4
  'tools/scene-workbench/src/render/texturedMeshRenderer.ts', // rules 1,4
]);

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
  (f) => !MACHINERY.has(f) && (f.endsWith('Renderer.ts') || /\/render\/(draw|dispatch)\//.test(f)),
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
  return sf.getDescendants().some((n) => {
    if (!Node.isPropertyAssignment(n) || n.getName() !== 'specs') return false;
    const value = n.getInitializer();
    if (!value || !Node.isObjectLiteralExpression(value)) return false; // an identifier/call is checked below
    return value.getProperties().some((p) => {
      if (!Node.isPropertyAssignment(p)) return true; // spread / shorthand: not a declared entry
      const v = p.getInitializer();
      const root = v && rootIdentifier(v);
      return root === undefined || !pipelineImports.has(root);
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
  if (file.endsWith('Renderer.ts') && rendererBreaksRule4(sf)) broken.add(4);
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
