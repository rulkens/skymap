/**
 * packages/eye-bench may import itself and packages/shared freely, but any other repo file only
 * from the list below, which is the bench's whole point: the eye Layer's slot (the one loading path) and environment URLs, the
 * retinal cells Layer, the pupil bounds, the app's Select and the shader tree's present shader. Like the MCPM
 * workbench's ratchet (mcpmWorkbenchBoundary.test.ts, ADR 0017) a new import of an unlisted file
 * fails, and so does a listed file nothing imports any more. Bare specifiers and the package's
 * own tests are not checked.
 */
import { existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cssSpecifiers } from '../helpers/conventions/cssSpecifiers';
import { tsSpecifiers } from '../helpers/conventions/tsSpecifiers';
import { walkFiles } from '../helpers/conventions/walkFiles';

const PACKAGE = 'packages/eye-bench';
const FREE = [`${PACKAGE}/`, 'packages/shared/'];

const ALLOWED: ReadonlySet<string> = new Set([
  // The renderer under test and what hosting it needs.
  'src/layers/eye/globe/load/createEyeSlot.ts',
  'src/layers/eye/globe/load/eyeEnvironmentUrls.ts',
  'src/@types/eye/EyeView.d.ts',
  'src/layers/eye/globe/@types/EyeRenderer.d.ts',
  // The scene pass's targets the eye takes, which the cells take too.
  'src/@types/eye/EyeRendererOptions.d.ts',
  // The sub-layer table the Model toggles derive from, and the draw flags they feed.
  'src/layers/eye/globe/@types/subLayers/EyeDrawFlags.d.ts',
  // The sub-layer ids a label belongs to, and the GLB node names its anchors are read from.
  'src/layers/eye/globe/@types/subLayers/EyeSubLayerId.d.ts',
  'src/layers/eye/globe/data/eyeGlbNodes.constants.ts',
  'src/layers/eye/globe/load/loadEyeEnvironment.ts',
  'src/@types/eye/EyeEnvironment.d.ts',
  'src/layers/eye/globe/data/pupilRadiusMaxMm.constant.ts',
  'src/layers/eye/globe/data/pupilRadiusMinMm.constant.ts',
  'src/layers/eye/globe/data/pupilRadiusRestMm.constant.ts',
  // The far ends' fade the renderer draws with no flag, the End fade slider's default.
  'src/layers/eye/globe/data/eyeEndFadeMm.constant.ts',
  // The retina wall's frame, so the fovea and optic disc labels sit where the maps put them.
  'src/layers/eye/globe/@types/retinaOct/EyeRetinaWallFrame.d.ts',
  'src/layers/eye/globe/data/retinaOct/eyeFoveaPit.constant.ts',
  'src/layers/eye/globe/utils/retinaOct/retinaWallFrame.ts',
  // The retina ellipsoid and the OCT patch's disc: the fovea site's bowl, and what a double-click hits.
  'src/layers/eye/globe/data/retinaOct/eyeRetinaEllipsoid.constants.ts',
  'src/layers/eye/globe/data/retinaOct/eyeRetinaPatchDisc.constants.ts',
  // The app's bounds on a focus move's time, an ease in and out, and its body arrival framing,
  // so a bench flight moves as the app's double-click does.
  'src/utils/math/smootherstep.ts',
  'src/data/camera/focusMoveDefaults.ts',
  'src/data/selection/bodyFocus.ts',
  // The app's camera arms, reused as is where they take plain values: the bench's site arm
  // (src/camera/arms/site) is the app's with the site as data, and moves back there.
  'src/@types/camera/pose/BodyFixedPose.d.ts',
  'src/@types/camera/pose/SitePose.d.ts',
  'src/@types/camera/pose/EyeFrame.d.ts',
  'src/@types/camera/orbitCamera/CameraTuning.d.ts',
  'src/@types/scene/SceneBodyId.d.ts',
  'src/@types/scene/SurfaceSiteId.d.ts',
  'src/@types/math/Mat3.d.ts',
  'src/data/camera/cameraTuning.ts',
  'src/services/engine/camera/arms/site/data/siteCameraArm.ts',
  'src/services/engine/camera/arms/utils/siteEyeFrame.ts',
  'src/services/engine/camera/input/utils/orbitRadPerPixel.ts',
  'src/services/engine/camera/input/utils/spentZoomFactor.ts',
  'src/utils/camera/surfaceFrame/bodyFixedEyeM.ts',
  'src/utils/camera/surfaceFrame/canonicalBasisAt.ts',
  'src/utils/math/dot3.ts',
  'src/utils/math/wrapRad.ts',
  'src/utils/object/findByIdOrThrow.ts',
  // The bench's own present shader, in the one shader tree.
  'src/services/gpu/shaders/eyeBench/vertex.wesl',
  'src/services/gpu/shaders/eyeBench/fragment.wesl',
  'src/layers/eye/globe/@types/geometry/EyeGeometry.d.ts',
  'src/@types/eye/EyeMeshPart.d.ts',
  'src/layers/eye/globe/data/irisProfile.constants.ts',
  // The dilation maps the anchors follow, so a label points at the tissue the renderer draws.
  'src/layers/eye/globe/utils/irisRestRadius.ts',
  'src/layers/eye/globe/utils/pupilRemap.ts',
  // The app's dropdown, for the panel's choices.
  'src/components/common/Select/Select.tsx',
  // The app's own label renderer and what it takes: the anatomy labels are drawn by it.
  'src/services/gpu/renderers/labels/labelRenderer.ts',
  'src/services/gpu/labelLayout/loadFontAtlases.ts',
  'src/services/gpu/labelLayout/textLayoutOf.ts',
  'src/services/gpu/labelLayout/writeGlyphInstances.ts',
  'src/utils/labels/createLabelRecords.ts',
  'src/utils/labels/markRecordsDirty.ts',
  'src/utils/labels/writeLabelRecord.ts',
  'src/data/fonts.ts',
  'src/data/labels/labelRecordLayout.ts',
  'src/data/labels/labelSizingDefaults.ts',
  'src/data/labels/labelStyles.ts',
  'src/@types/rendering/LoadedFontAtlases.d.ts',
  'src/@types/rendering/OutputProjection.d.ts',
  // The leader renderer's shaders (the app has no screen-space line renderer a label could borrow),
  // and the blend it shares with the app's overlays.
  'src/services/gpu/shaders/eyeBench/leader/vertex.wesl',
  'src/services/gpu/shaders/eyeBench/leader/fragment.wesl',
  'src/services/gpu/lib/blendStates.ts',
  // The automation hook's type, so `npm run shot` reads the page like the app's.
  'src/@types/automation/SkymapHook.d.ts',
  // The app's scale bar, its maths and its width, so the bench's legend reads as the app's does.
  'src/components/ScaleBar/ScaleBar.tsx',
  'src/services/engine/helpers/scaleBar.ts',
  'src/@types/engine/ScaleInfo.d.ts',
  'src/data/layout/scaleTargetPx.ts',
  'src/data/scaleUnits.ts',
  // The app's lens shift and view covers, so the eye centres beside the floating panel as the
  // app's view does beside its panels: the panel's measure, the shift's target and ease, the
  // off-axis projection, and the free rectangle the labels keep to.
  'src/hooks/useViewCover.ts',
  'src/hooks/useIsMobile.ts',
  'src/@types/layout/ViewCover.d.ts',
  'src/@types/layout/InsetsPx.d.ts',
  'src/data/layout/noInsetsPx.ts',
  'src/services/engine/camera/lens/utils/coverShiftNdc.ts',
  'src/services/engine/camera/lens/utils/easedShiftNdc.ts',
  'src/services/engine/camera/lens/utils/shiftedFrustum.ts',
  'src/utils/camera/frustum/frustumPerspective.ts',
  'src/@types/rendering/ScreenRectPx.d.ts',
  // The workbenches' gesture recognizer, aggregator and drag maths, shared with the MCPM workbench.
  'tools/utils/camera/orbitDragDelta.ts',
  'tools/utils/input/attachOrbitControls.ts',
  'tools/utils/input/createInputAggregator.ts',
  // The app's bloom, called as is so the eye's highlights glow as they will in the app: its pass
  // sequence and pyramid, its targets' depth and sizes, its film default (off), its settings and
  // the Display panel's defaults and Threshold ceiling the Bloom rows copy.
  'src/services/gpu/passes/encodeBloom.ts',
  'src/services/gpu/passes/bloomPyramid.ts',
  'src/data/bloomConstants.ts',
  'src/utils/gpu/reducedTargetSize.ts',
  'src/data/film/filmDefaults.ts',
  'src/@types/settings/BloomSettings.d.ts',
  'src/data/defaults.ts',
  'src/data/starRenderConstants.ts',
  // The retinal cells Layer (not registered in the app yet), drawn beside the eye: its loaders,
  // renderer, placement and palette, the fade bands it reveals by, the window it opens in the
  // retina, and the chromatin in its nucleus. The chain's view folds in f64, so it takes the
  // app's f64 projection.
  'src/layers/retinalCells/chain/@types/AffineRows.d.ts',
  'src/layers/retinalCells/chain/@types/CellAssetId.d.ts',
  'src/layers/retinalCells/chain/@types/CellColourId.d.ts',
  'src/layers/retinalCells/chain/@types/CellDrawFlags.d.ts',
  'src/layers/retinalCells/chain/@types/CellGeometry.d.ts',
  'src/layers/retinalCells/chain/@types/CellMeshId.d.ts',
  'src/layers/retinalCells/chain/@types/CellPart.d.ts',
  'src/layers/retinalCells/chain/@types/CellRenderer.d.ts',
  'src/layers/retinalCells/chain/data/cellAssets.constant.ts',
  'src/layers/retinalCells/chain/data/cellPalette.constant.ts',
  'src/layers/retinalCells/chain/data/cellsFadeBandMm.constant.ts',
  'src/layers/retinalCells/chain/data/chainWindowReach.constant.ts',
  'src/layers/retinalCells/chain/data/eyeFromCell.constant.ts',
  'src/layers/retinalCells/chain/load/fetchCellGlb.ts',
  'src/layers/retinalCells/chain/load/parseCellGlb.ts',
  'src/layers/retinalCells/chain/load/parseCellSynapses.ts',
  'src/layers/retinalCells/chain/render/createCellRenderer.ts',
  'src/layers/retinalCells/chain/utils/affineColumnMajor.ts',
  'src/layers/retinalCells/chain/utils/chainRevealOf.ts',
  'src/layers/retinalCells/chain/utils/chainTissueWindow.ts',
  'src/layers/retinalCells/neighbours/data/neighbourParts.constants.ts',
  'src/layers/retinalCells/chromatin/data/chromatinCube.constants.ts',
  'src/layers/retinalCells/chromatin/data/chromatinFadeBandMm.constant.ts',
  'src/layers/retinalCells/chromatin/load/parseChromatinCube.ts',
  'src/layers/retinalCells/chromatin/utils/cameraFromClip.ts',
  'src/layers/retinalCells/chromatin/utils/cutInCell.ts',
  'src/utils/camera/frustum/frustumPerspectiveF64.ts',
  // The mesh's connected pieces, which the cell labels anchor on as the cells' tone does.
  'src/@types/mesh/MeshComponents.d.ts',
  'src/utils/mesh/meshComponents.ts',
  // The app's GPU timing service and the tools' rolling rows over it, so the bench's pass times
  // are measured as the app's DebugPanel and the galaxy renderer measure theirs.
  'src/services/gpu/timing/gpuTimingService.ts',
  'src/@types/gpu/timing/GpuTimingService.d.ts',
  'tools/utils/gpu/createPassTimingWindows.ts',
  'tools/@types/gpu/PassTiming.d.ts',
  // Tool helpers.
  'tools/utils/vite/weslStaticPlugin.ts',
]);

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

// Repo-relative file a relative specifier names; `?static`/`?worker` and an omitted extension allowed.
function targetOf(file: string, spec: string): string {
  const base = relative(process.cwd(), resolve(join(dirname(file), spec.replace(/\?.*$/, ''))));
  const path = ['', '.ts', '.tsx', '.d.ts', '/index.ts'].map((ext) => base + ext).find(isFile);
  return (path ?? base).replace(/\\/g, '/');
}

function outsideTargets(file: string): string[] {
  return (file.endsWith('.css') ? cssSpecifiers(file) : tsSpecifiers(file))
    .filter((spec) => spec.startsWith('.'))
    .map((spec) => targetOf(file, spec))
    .filter((target) => !FREE.some((root) => target.startsWith(root)));
}

const files = walkFiles(PACKAGE, ['.ts', '.tsx', '.css']).filter(
  (file) => !file.startsWith(`${PACKAGE}/tests/`) && !file.includes('/dist/'),
);
const imported = new Set(files.flatMap(outsideTargets));

describe('packages/eye-bench imports from outside itself and packages/shared only what is listed', () => {
  expect(files.length).toBeGreaterThan(0);

  it.each(files)('%s', (file) => {
    expect(
      outsideTargets(file).filter((target) => !ALLOWED.has(target)),
      'Import it from packages/shared (move it there with its own imports), or keep the bench ' +
        'to the renderer, the Panel and the shader tree it already reaches.',
    ).toEqual([]);
  });

  it('lists only files the bench still imports', () => {
    expect(
      [...ALLOWED].filter((path) => !imported.has(path)),
      'Nothing imports these any more: delete them from ALLOWED.',
    ).toEqual([]);
  });
});
