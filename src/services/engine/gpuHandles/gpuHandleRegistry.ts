import { createCompositorRenderer } from '../../gpu/renderers/compositor/render/compositorRenderer';
import { createRenderTargets } from '../../gpu/renderTargets';
import { composeRenderTargetRows } from '../layer/composeRenderTargetRows';
import { createBloomFilmRenderer } from '../../gpu/renderers/bloom/render/bloomFilmRenderer';
import { createBloomRenderer } from '../../gpu/renderers/bloom/render/bloomRenderer';
import { createMeshBodyRenderer } from '../../gpu/renderers/bodies/render/meshBodyRenderer';
import { createCubeFaceBlitRenderer } from '../../gpu/renderers/cubeFaceBlit/render/cubeFaceBlitRenderer';
import { createDomeResampleRenderer } from '../../gpu/renderers/domeResample/render/domeResampleRenderer';
import { createOcclusionMaskRenderer } from '../../gpu/renderers/occlusionMask/render/occlusionMaskRenderer';
import { createBodyPickRenderer } from '../../gpu/renderers/bodies/render/bodyPickRenderer';
import { createOrbitTrailRenderer } from '../../gpu/renderers/bodies/render/orbitTrailRenderer';
import { createOrbitTrailImpostorRenderer } from '../../gpu/renderers/bodies/render/orbitTrailImpostorRenderer';
import { createSampledTrailRenderer } from '../../gpu/renderers/bodies/render/sampledTrailRenderer';
import { SLAB_REVERSED_Z, NEAR0, COSMO } from '../frame/slabs';
import { createFocusUniformBuffer } from '../../gpu/resources/createFocusUniformBuffer';
import { createLabelRenderer } from '../../gpu/renderers/labels/render/labelRenderer';
import { createLabelPickRenderer } from '../../gpu/renderers/labels/render/labelPickRenderer';
import { createLabel3DRenderer } from '../../gpu/renderers/labels3d/render/label3DRenderer';
import { createDebugLineRenderer } from '../../gpu/renderers/devTools/render/debugLineRenderer';
import { createLetterboxRenderer } from '../../gpu/renderers/letterbox/render/letterboxRenderer';
import { createStarPointRenderer } from '../../gpu/renderers/starPoints/render/starPointRenderer';
import { createSelectionRingRenderer } from '../../gpu/renderers/selectionRing/render/selectionRingRenderer';
import { createPickDebugOverlayRenderer } from '../../gpu/renderers/pickDebugOverlay/render/pickDebugOverlayRenderer';
import { createPickProgram, pickDepthFormat } from '../frame/pickProgram';
import {
  HDR_TARGET_FORMAT,
  FOREGROUND_DEPTH_FORMAT,
  OCCLUSION_MASK_FORMAT,
} from '../../../data/renderTargetFormats';

import type { GpuHandleRow } from '../../../@types/engine/handles/GpuHandleRow';
import type { GpuHandleKey } from '../../../@types/engine/handles/GpuHandleKey';
import type { GpuHandleConstructDeps } from '../../../@types/engine/handles/GpuHandleConstructDeps';
import type { EngineState } from '../../../@types/engine/state/EngineState';

// `as const satisfies`, not an annotation: an annotation widens `key` back to
// `GpuHandleKey`, making the totality check below vacuously true. `as const`
// gives `construct` no contextual type, so rows spell out their parameter types.
/**
 * the table `constructGpuHandles` / `destroyGpuHandles` walk.
 * One row per `GpuHandleKey`, `focusUniform` first; `pickProgram`
 * (`constructPhase: 'wireInput'`) is LAST so reverse-order teardown destroys it
 * first. `rebuildOnSwapFormat: true` marks rows `buildSwapRenderers.ts` rebuilds.
 */
export const GPU_HANDLE_ROWS = [
  // focusUniform first: teardown reverses the array and destroys it LAST, because a
  // Layer's pick renderer captures its bind group at construction.
  {
    key: 'focusUniform',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createFocusUniformBuffer(deps.ctx.device),
  },
  // The compositor variants (`compositorFor` picks one per step). Each is its own renderer so a
  // variant compiles only when its step first runs; the two that draw into the swap chain bake
  // its format and rebuild with it.
  {
    key: 'compositorTonemap',
    rebuildOnSwapFormat: true,
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createCompositorRenderer(deps.ctx.device, {
        blend: 'replace',
        dstFormat: deps.ctx.format,
        film: false,
      }),
  },
  {
    key: 'compositorFilm',
    rebuildOnSwapFormat: true,
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createCompositorRenderer(deps.ctx.device, {
        blend: 'replace',
        dstFormat: deps.ctx.format,
        film: true,
      }),
  },
  {
    key: 'compositorOver',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createCompositorRenderer(deps.ctx.device, {
        blend: 'over',
        dstFormat: HDR_TARGET_FORMAT,
        film: false,
      }),
  },
  {
    key: 'compositorCopy',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createCompositorRenderer(deps.ctx.device, {
        blend: 'replace',
        dstFormat: HDR_TARGET_FORMAT,
        film: false,
      }),
  },
  {
    // `state`, not a defaults constant: `mw-aggregate`'s `scale` is a function of
    // `settings.milkyWay.cloud.aggregateDivisor`, which every reconcile re-reads.
    key: 'renderTargets',
    construct: async (state: EngineState, deps: GpuHandleConstructDeps) =>
      createRenderTargets(
        deps.ctx.device,
        composeRenderTargetRows(deps.ctx.format, state.layerTargets),
        { width: deps.ctx.canvas.width, height: deps.ctx.canvas.height },
        state,
      ),
  },
  // The swap-chain-format rows `buildSwapRenderers` rebuilds.
  {
    key: 'labelRendererCosmo',
    rebuildOnSwapFormat: true,
    construct: async (state: EngineState, deps: GpuHandleConstructDeps) =>
      createLabelRenderer(deps.ctx.device, { targetFormat: deps.ctx.format }),
  },
  {
    key: 'debugLineRenderer',
    rebuildOnSwapFormat: true,
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createDebugLineRenderer(deps.ctx.device, deps.ctx.format),
  },
  {
    key: 'letterboxRenderer',
    rebuildOnSwapFormat: true,
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createLetterboxRenderer(deps.ctx.device, { targetFormat: deps.ctx.format }),
  },
  {
    key: 'glintHandoffRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createStarPointRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
  },
  {
    key: 'selectionRingRenderer',
    rebuildOnSwapFormat: true,
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createSelectionRingRenderer(deps.ctx.device, deps.ctx.format),
  },
  {
    key: 'pickDebugOverlay',
    rebuildOnSwapFormat: true,
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createPickDebugOverlayRenderer(deps.ctx.device, { targetFormat: deps.ctx.format }),
  },
  {
    key: 'labelRendererNear',
    rebuildOnSwapFormat: true,
    construct: async (state: EngineState, deps: GpuHandleConstructDeps) =>
      createLabelRenderer(deps.ctx.device, { targetFormat: deps.ctx.format }),
  },

  // The two label pick providers are NOT `rebuildOnSwapFormat` rows: they draw into the
  // pick program's fixed-format r32uint targets, so an HDR toggle leaves them valid.
  // Depth format comes from `pickDepthFormat`, the function that sizes the target.
  {
    key: 'labelPickRendererCosmo',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createLabelPickRenderer(deps.ctx.device, pickDepthFormat(COSMO), SLAB_REVERSED_Z[COSMO]!),
  },
  {
    key: 'labelPickRendererNear',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createLabelPickRenderer(deps.ctx.device, pickDepthFormat(NEAR0), SLAB_REVERSED_Z[NEAR0]!),
  },
  {
    // Draws into HDR (rgba16float), not the swap chain: no rebuildOnSwapFormat.
    key: 'label3DRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createLabel3DRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
  },
  {
    key: 'bloomPyramid',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createBloomRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
  },
  {
    key: 'bloomFilm',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createBloomFilmRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
  },
  {
    // Draws into a probe's cube (`meshBodyRenderer` mints it in this format).
    key: 'cubeFaceBlitRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createCubeFaceBlitRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
  },
  {
    key: 'domeResampleRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createDomeResampleRenderer(deps.ctx.device, {
        targetFormat: HDR_TARGET_FORMAT,
        occlusionFormat: OCCLUSION_MASK_FORMAT,
      }),
  },
  {
    key: 'occlusionMaskRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createOcclusionMaskRenderer(deps.ctx.device, { targetFormat: OCCLUSION_MASK_FORMAT }),
  },
  {
    key: 'bodyPickRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createBodyPickRenderer(deps.ctx.device, SLAB_REVERSED_Z[NEAR0]!),
  },
  {
    key: 'orbitTrailRenderer',
    construct: async (state: EngineState, deps: GpuHandleConstructDeps) =>
      createOrbitTrailRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
  },
  {
    key: 'orbitTrailImpostorRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createOrbitTrailImpostorRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
  },
  {
    key: 'sampledTrailRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createSampledTrailRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
  },
  {
    // Mesh bodies ride a host's body slab: pipeline formats are the `foreground:0`
    // row's own (data/renderTargetFormats.ts).
    key: 'meshBodyRenderer',
    construct: async (_state: EngineState, deps: GpuHandleConstructDeps) =>
      createMeshBodyRenderer(deps.ctx.device, {
        targetFormat: HDR_TARGET_FORMAT,
        depthFormat: FOREGROUND_DEPTH_FORMAT,
        reversedZ: SLAB_REVERSED_Z[NEAR0]!,
      }),
  },

  // wireInput-phase rows: constructed once `focusUniform` exists, declared LAST so
  // reverse-order teardown destroys them FIRST.
  {
    key: 'pickProgram',
    constructPhase: 'wireInput',
    construct: async (state: EngineState, deps: GpuHandleConstructDeps) =>
      createPickProgram({
        device: deps.ctx.device,
        canvas: deps.ctx.canvas,
        state,
        passes: state.passes,
      }),
  },
] as const satisfies readonly GpuHandleRow[];

// Compile-time totality: fails `tsc` if a `GpuHandleKey` has no row. No `as` cast:
// `as X extends true ? true : never` accepts either direction of assignability, so
// it silently succeeds even when a row is missing.
type _AssertEveryKeyCovered = GpuHandleKey extends (typeof GPU_HANDLE_ROWS)[number]['key']
  ? true
  : [
      'missing a GPU_HANDLE_ROWS row for',
      Exclude<GpuHandleKey, (typeof GPU_HANDLE_ROWS)[number]['key']>,
    ];
const _totalityCheck: _AssertEveryKeyCovered = true;
