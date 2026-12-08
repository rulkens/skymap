/**
 * oneMpcSeam — structural gate: only `bodyRelativePose.ts`, `poseFrameConversion.ts` (world-arm/
 * body-arm pair) and `viewBodyPose.ts` may convert between world Mpc and a body-slab's
 * metre-native frame. Every other file on the body-slab render path or the engaged camera
 * path consumes their output, never `SCALE_UNITS.MPC_TO_M`/`.M_TO_MPC`: a second site is how
 * near-plane math drifts out of metres. An AST assertion (ts-morph), not a source-text grep:
 * no behavioural test can express "these files never touch these constants" (cf.
 * `forbiddenPaths.test.ts`). `.wesl` files have no TS import graph, so get an occurrence scan.
 */
import { describe, it, expect, vi } from 'vitest';
import { SyntaxKind } from 'ts-morph';
import { readFileSync } from 'node:fs';
import { parseOnlyProject } from '../../../helpers/conventions/parseOnlyProject';
import { walkFiles } from '../../../helpers/conventions/walkFiles';

const FORBIDDEN_MEMBERS = ['MPC_TO_M', 'M_TO_MPC'];

// The seams themselves: deliberately excluded from TS_FILES below (they
// ARE the allowed conversion sites), documented instead in the first `it`.
const SEAM_FILES: readonly string[] = [
  'src/services/engine/camera/bodyFrame/bodyRelativePose.ts',
  'src/services/engine/camera/arms/body/poseFrameConversion.ts',
  'src/services/engine/camera/bodyFrame/viewBodyPose.ts',
];

// The body-slab and engaged-camera paths, DERIVED by sweeping directories (`walk` recurses), so a
// new file there is gated with no hand-edit. The single-file entries below stay named so a
// rename is a deliberate edit, not a silent drop.
const TS_FILES: readonly string[] = [
  ...walkFiles('src/services/engine/frame', ['.ts']),
  ...walkFiles('src/services/gpu/renderers/bodies', ['.ts']),
  ...walkFiles('src/services/engine/camera', ['.ts']),
  ...walkFiles('src/utils/camera', ['.ts']),
  ...walkFiles('src/layers', ['.ts']),
  'src/utils/star/starSphereRangeM.ts',
].filter((f) => !SEAM_FILES.includes(f));

// A glob typo (wrong dir name, wrong extension) would silently sweep zero
// files and this whole test would vacuously pass — assert the sweep found
// real content, and specifically the files each finding was written about.
const KNOWN_ANCHOR_FILES: readonly string[] = [
  'src/layers/body/earth/passes/earthPass.ts',
  'src/services/engine/frame/timing/timedSlots.ts',
  'src/services/engine/frame/visibleSlabBodies.ts',
  'src/layers/body/spheres/render/planetRenderer.ts',
  'src/services/engine/camera/drivers/cameraDrivers.ts',
  'src/services/engine/camera/arms/world/applyInputToCamera.ts',
  'src/utils/camera/projection/computeViewProj.ts',
  'src/layers/galaxyCatalog/pointSprites/passes/galaxyPointSpritesPass.ts',
];

const WESL_FILES: readonly string[] = walkFiles('src/services/gpu/shaders/bodies', ['.wesl']);

// Files on the gated paths allowed to bridge Mpc<->m outside SEAM_FILES, and why. Each entry
// names its category so a NEW use needs its own line.
const SCALE_UNITS_ALLOW_LIST: ReadonlyMap<string, string> = new Map([
  [
    'src/layers/body/earth/passes/earthPass.ts',
    'cull/fade precedent — bridges radiusM to Mpc to call the shared apparentSizePx sub-pixel cull and cloudDeckFade (both outside the body-slab path, both Mpc-shaped APIs)',
  ],
  [
    'src/layers/body/surfaceTiles/patch/passes/surfaceTilesPass.ts',
    'fade precedent — bridges radiusM to Mpc for cloudDeckFade alone, so a patch and the base globe dissolve the deck shadow together (outside the body-slab path)',
  ],
  [
    'src/layers/body/clouds/passes/cloudShellPass.ts',
    'cull/fade precedent — bridges radiusM to Mpc for the same apparentSizePx cull and for cloudDeckFade (outside the body-slab path)',
  ],
  [
    'src/layers/body/rings/passes/ringsPass.ts',
    'cull/fade precedent — bridges the ring outer radius/distance to Mpc to call the shared apparentSizePx sub-pixel cull (outside the body-slab path)',
  ],
  [
    'src/services/engine/frame/visibleSlabBodies.ts',
    'candidacy-math precedent — the pixel-floor/frustum roster gate runs entirely in Mpc (camPosMpc, positionMpc); ruled correct in radar-seams-tests.md finding 1, not a re-derivation of a slab MVP',
  ],
  [
    'src/layers/body/atmosphere/present/drawsAtmosphere.ts',
    'cull precedent — bridges radiusM to Mpc to call the shared apparentSizePx sub-pixel cull, same shape as earthPass/cloudShellPass',
  ],
  [
    'src/layers/starCatalog/resolvedStars/passes/starSpheresPass.ts',
    "NEAR0 star-sphere precedent — scales a star's radiusM into the RENDER_ORIGIN_MPC-relative NEAR0 model matrix via composeBodyMvp, not the body-slab's composeBodySlabMvp",
  ],
  [
    'src/utils/star/starSphereRangeM.ts',
    "NEAR0 star-sphere precedent (spec §7.1) — folds a Mpc DISTANCE SCALAR (camera-to-sphere hypot) to metres for NEAR0's distanceRangeM, not a pose; the one exception spec §7.1 carves for the star-sphere interval",
  ],
  [
    'src/services/engine/frame/slabs.ts',
    "deriveSlabs is the seam's CALLER, not a second compose site: bodySlabRow's near/far/vp consume bodyRelativePose's already-metre-native pose untouched; its own MPC_TO_M/M_TO_MPC uses are COSMO's fixed distanceRangeM bracket and a body row's screen-footprint (radiusPx) bridge into bodyApparentDiameterPx — cull/fade precedent again, not pose math",
  ],
  [
    'src/services/engine/frame/deriveBodyStates.ts',
    "world-position precedent — phase 1c folds a surface site's AUTHORED metre offset (host radius + altitude) into the host's world Mpc position, the metres-in/Mpc-out boundary the authored table demands; no slab, no pose, no MVP",
  ],
  [
    'src/services/engine/frame/seatSurfaceSites.ts',
    "world-position precedent — deriveBodyStates' phase 1c again: the DebugPanel's metre seat offset joins a site's world Mpc position along its radial; no slab, no pose, no MVP",
  ],
  [
    'src/services/engine/camera/framing/pivotRadiusMpc.ts',
    "framing-bridge precedent — the row's radiusM to Mpc bridge feeding clampDistance's floor argument (zoom floor, pinch floor, follow driver's distance target all derive from it), not a pose re-derivation",
  ],
  [
    'src/layers/blackHoles/lensing/present/blackHoleLensEnvelopeM.ts',
    'fade precedent — bridges a metre distance to Mpc only to test it against the capture band Mpc goneAt, no slab MVP involved',
  ],
  [
    'src/layers/missions/craft/present/missionLabelSource.ts',
    "fade precedent — bridges a seed's metre reveal distance to the Mpc revealBand the label fade reads, no slab MVP involved",
  ],
  [
    'src/layers/starCatalog/bodies/sStarOrbitInfo.ts',
    "card-fact precedent — Sgr A*'s Schwarzschild radius goes metres to AU through Mpc for the S-star card's pericentre row; module-load data, no pose or MVP",
  ],
]);

function scaleUnitsMembersUsed(file: string): string[] {
  const sourceFile = parseOnlyProject.addSourceFileAtPath(file);
  const scaleUnitsImport = sourceFile
    .getImportDeclarations()
    .find((decl) => decl.getModuleSpecifierValue().endsWith('data/scaleUnits'));
  if (scaleUnitsImport === undefined) return [];
  const localName = scaleUnitsImport.getNamedImports().find((n) => n.getName() === 'SCALE_UNITS');
  if (localName === undefined) return [];

  return sourceFile
    .getDescendantsOfKind(SyntaxKind.PropertyAccessExpression)
    .filter((node) => node.getExpression().getText() === 'SCALE_UNITS')
    .map((node) => node.getName())
    .filter((name) => FORBIDDEN_MEMBERS.includes(name));
}

describe('the body-slab path never re-derives the Mpc<->metre conversion', () => {
  it('the directory sweep found real files, including each known anchor', () => {
    // A typo'd glob returns [] silently and every it.each would vacuously pass; 100 leaves
    // margin below the true count (~145 files).
    expect(TS_FILES.length).toBeGreaterThan(100);
    for (const anchor of KNOWN_ANCHOR_FILES) {
      expect(TS_FILES).toContain(anchor);
    }
  });

  it('no file outside the allow-list references SCALE_UNITS.MPC_TO_M or .M_TO_MPC', () => {
    const offenders = TS_FILES.filter((f) => !SCALE_UNITS_ALLOW_LIST.has(f)).flatMap((file) =>
      scaleUnitsMembersUsed(file).map((member) => `${file}: SCALE_UNITS.${member}`),
    );
    expect(offenders).toEqual([]);
  });

  it('every allow-listed file still uses a SCALE_UNITS Mpc<->metre member', () => {
    // A file wrongly listed here (no actual use) is stale.
    const stale = [...SCALE_UNITS_ALLOW_LIST.keys()].filter(
      (file) => scaleUnitsMembersUsed(file).length === 0,
    );
    expect(stale).toEqual([]);
  });

  it('no .wesl file contains an Mpc<->metre conversion constant', () => {
    const offenders = WESL_FILES.flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return FORBIDDEN_MEMBERS.filter((member) => source.includes(member)).map(
        (member) => `${file}: ${member}`,
      );
    });
    expect(offenders).toEqual([]);
  });
});

// One `it` walks the whole tree, so the 5 s default is too tight on a slow CI runner.
vi.setConfig({ testTimeout: 30_000 });
