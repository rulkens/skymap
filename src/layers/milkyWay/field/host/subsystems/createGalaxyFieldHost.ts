/**
 * createGalaxyFieldHost — the v2 field behind the narrow `GalaxyFieldHost`
 * contract the app and the tool share: the renderer, the ISM readback that
 * sets `youngStars.invMeanNorm`, the frame-lane derivation, and the direction
 * cache (which tiers a still eye reads from cube maps in place of their splat
 * pass). The renderer, the readbacks and the cache's status come back as
 * `debug` for the tool's diagnostics.
 */
import type { FieldCacheKey } from '../../cache/@types/FieldCacheKey';
import type { FieldCacheState } from '../../cache/@types/FieldCacheState';
import type { FieldCacheAdvance } from '../../cache/@types/FieldCacheAdvance';
import type { FieldCacheStep } from '../../cache/@types/FieldCacheStep';
import type { FieldPlanInput } from '../@types/FieldPlanInput';
import type { FieldPlanResult } from '../@types/FieldPlanResult';
import type { FieldView } from '../../@types/FieldView';
import type { GalaxyFieldFrame } from '../../@types/GalaxyFieldFrame';
import type { FieldCacheStatus } from '../../cache/@types/FieldCacheStatus';
import type { FieldFramePlan } from '../../@types/FieldFramePlan';
import type { FieldHostTuning } from '../@types/FieldHostTuning';
import type { GalaxyFieldHost } from '../@types/GalaxyFieldHost';
import type { GalaxyFieldHostDebug } from '../@types/GalaxyFieldHostDebug';
import type { GalaxyFieldHostDeps } from '../@types/GalaxyFieldHostDeps';
import type { GalaxyIsmMap } from '../../../../../@types/galaxy/GalaxyIsmMap';
import type { YoungStarsLanes } from '../../header/@types/YoungStarsLanes';

import { areaWeightedMeanIsmMapChannel } from '../../ismMap/utils/areaWeightedMeanIsmMapChannel';
import { createFieldDirectionCache } from '../../cache/subsystems/createFieldDirectionCache';
import { cubeFaceView } from '../../cache/utils/cubeFaceView';
import { distance3 } from '../../../../../utils/math/distance3';
import { FIELD_CACHE_EYE_TOLERANCE } from '../../cache/data/fieldCacheEyeTolerance';
import { FIELD_HEADER_FLOATS } from '../../header/render/packFieldUniforms';
import { fieldCacheAnchorEye } from '../../cache/utils/fieldCacheAnchorEye';
import { fieldCacheFaceRender } from '../../cache/utils/fieldCacheFaceRender';
import { fieldCacheFaceSize } from '../../cache/utils/fieldCacheFaceSize';
import { fieldCacheSteps } from '../../cache/utils/fieldCacheSteps';
import { FIELD_CACHE_SPAN_ENDS } from '../../cache/data/fieldCacheSpanEnds';
import { stepFieldCacheState } from '../../cache/utils/stepFieldCacheState';
import { createGalaxyFieldRenderer } from '../../render/createGalaxyFieldRenderer';
import { createIsmMapReadbacks } from '../render/createIsmMapReadbacks';
import { deriveFieldFrameLanes } from '../utils/deriveFieldFrameLanes';
import { ismMapGridRadius } from '../../ismMap/utils/ismMapGridRadius';
import { planFieldFrame } from '../utils/planFieldFrame';
import { youngDiscFade } from '../utils/youngDiscFade';

const EMPTY: FieldPlanResult = {
  plan: { encodes: [], composites: [], fromCache: [] },
  cacheWake: 'none',
};
const NO_CACHE: FieldCacheState = { key: null, built: 0, candidate: null, stillFrames: 0 };

export function createGalaxyFieldHost(
  device: GPUDevice,
  deps: GalaxyFieldHostDeps,
): { host: GalaxyFieldHost; debug: GalaxyFieldHostDebug } {
  // The hook fires only from a rebuild inside `setMixture`/`stepIsmMap`, never
  // during construction, so `readbacks` is initialised by the time it runs.
  const renderer = createGalaxyFieldRenderer(device, {
    makeShader: deps.makeShader,
    hdrFormat: deps.hdrFormat,
    dustMapFormat: deps.dustMapFormat,
    // The landing is the map `invMeanNorm` is computed from, which the shader
    // reads; until the first landing that lane is 1.
    onIsmMapRebuilt: (grid) => readbacks.requestIsmMap(grid, deps.onIsmMapLanded),
    onOrientationRebuilt: deps.onOrientationRebuilt,
  });
  const readbacks = createIsmMapReadbacks({
    device,
    ismMapGenerator: renderer.ismMapGenerator,
    orientation: renderer.ismMapOrientation,
  });

  // One value gates both encode and composites: untuned, the plan is empty
  // and `encode` returns, so no stale or unbuilt target is ever drawn.
  let tuning: FieldHostTuning | null = null;
  // Keyed on (map identity, gamma) rather than computed at the landing: gamma
  // is a live knob that can move on its own between landings.
  let youngStarsMeanCache: {
    readonly map: GalaxyIsmMap | null;
    readonly gamma: number;
    readonly invMeanNorm: number;
  } | null = null;

  /**
   * `1 / (area-weighted mean of pow(stars, gamma))`. No map yet, or a shaped
   * mean of 0 (quiet disc, cleared tracer), gives 1: the identity multiplier,
   * which youngFragment.wesl only reaches behind a component's `starsWeight > 0`.
   */
  function invMeanNormFor(map: GalaxyIsmMap | null, gamma: number): number {
    const cached = youngStarsMeanCache;
    if (cached && Object.is(cached.map, map) && cached.gamma === gamma) return cached.invMeanNorm;
    const shapedMean = map
      ? areaWeightedMeanIsmMapChannel(map, (texel) => Math.pow(Math.max(texel.stars, 0), gamma))
      : 0;
    const invMeanNorm = shapedMean > 0 ? 1 / shapedMean : 1;
    youngStarsMeanCache = { map, gamma, invMeanNorm };
    return invMeanNorm;
  }

  function youngStars(current: FieldHostTuning): YoungStarsLanes {
    // `?? 1`: a preset saved before `youngStars.contrast` existed has no such
    // key, and 1 is gamma's identity.
    const gamma = current.field.hii.youngStars?.contrast ?? 1;
    return { contrastGamma: gamma, invMeanNorm: invMeanNormFor(readbacks.ismMapData, gamma) };
  }

  // ---- direction cache ----
  /** What the resample scales an emission cube by; the faces' cut floor is sized for it. */
  const emissionGain = (current: FieldHostTuning, exposure: number): number =>
    exposure * current.render.galaxyWeight;
  const cache = createFieldDirectionCache(device, {
    makeShader: deps.makeShader,
    hdrFormat: deps.hdrFormat,
    dustMapFormat: deps.dustMapFormat,
  });
  let cacheState = NO_CACHE;
  // Frozen while a build is under way or served: the order follows the views
  // the build started under, and a head turn must not reshuffle it.
  let cacheSteps: readonly FieldCacheStep[] = [];

  /** What a cube face is drawn with: exposure 1 and `fieldCacheFaceRender`'s lanes. */
  function cacheFrame(
    current: FieldHostTuning,
    render: FieldHostTuning['render'],
    camera: FieldView,
  ): GalaxyFieldFrame {
    return {
      camera,
      view: deriveFieldFrameLanes({
        camera,
        exposure: 1,
        dustReachR: renderer.dustHeaderLanes.reachR,
        outerRadius: current.geometry.outerRadius,
        render,
      }),
      render,
      youngStars: youngStars(current),
    };
  }

  /** Null declines the cache for this frame: every tier is drawn directly. */
  function wantedCacheKey(
    input: FieldPlanInput,
    current: FieldHostTuning,
    faceRender: FieldHostTuning['render'] | null,
    tolerance: number,
  ): FieldCacheKey | null {
    // The quad cap is sized in NDC, so a capped face differs from a capped view.
    if (input.direct || faceRender === null || current.render.hiiQuadCap !== 0) return null;
    const { views, targets } = input;
    const first = views[0];
    if (!first || views.some((view) => distance3(view.eye, first.eye) > tolerance)) return null;
    const dustMap = fieldCacheFaceSize(targets.dustMap.sizePx.height, views);
    const field = fieldCacheFaceSize(targets.field.sizePx.height, views);
    const dig = fieldCacheFaceSize(targets.dig.sizePx.height, views);
    if (dustMap === null || field === null || dig === null) return null;
    const eye = fieldCacheAnchorEye(cacheState, first.eye, tolerance);
    const headers = new Float32Array(2 * FIELD_HEADER_FLOATS);
    renderer.writeHeaderKey(
      targets,
      cacheFrame(current, faceRender, cubeFaceView(0, eye)),
      headers,
    );
    return {
      eye: [eye[0], eye[1], eye[2]],
      faceSizes: { dustMap, field, dig },
      contentRevision: renderer.contentRevision,
      headers,
    };
  }

  /** Advance the cache by one frame, submitting the step it builds. */
  function advanceCache(
    input: FieldPlanInput,
    current: FieldHostTuning,
    direct: FieldFramePlan,
  ): FieldCacheAdvance {
    const tolerance = (input.direct ? undefined : input.eyeTolerance) ?? FIELD_CACHE_EYE_TOLERANCE;
    const faceRender = input.direct
      ? null
      : fieldCacheFaceRender(current.render, emissionGain(current, input.exposure));
    const wanted = wantedCacheKey(input, current, faceRender, tolerance);
    if (cacheState.built === 0) {
      cacheSteps = input.direct
        ? []
        : fieldCacheSteps(direct.encodes, input.views, FIELD_CACHE_SPAN_ENDS);
    }
    const advance = stepFieldCacheState(cacheState, { wanted, steps: cacheSteps, tolerance });
    cacheState = advance.state;
    const { key } = cacheState;
    if (key === null) cache.release();
    else if (advance.reallocate) cache.allocate(key.faceSizes);
    // A build step implies a wanted key, which implies the face lanes.
    if (key !== null && advance.build && faceRender !== null) {
      const { face, tier, span } = advance.build;
      // Its own encoder and submit: the headers are single buffers, and a
      // write applies to every pass of the submit it precedes, so a face
      // recorded into a view's encoder would be drawn with that view's camera.
      const encoder = device.createCommandEncoder({ label: `galaxy:fieldCache:${tier}:${face}` });
      renderer.encode(
        encoder,
        { encodes: [tier], composites: [], fromCache: [] },
        cache.faceTargets(face),
        cacheFrame(current, faceRender, cubeFaceView(face, key.eye)),
        span,
      );
      device.queue.submit([encoder.finish()]);
    } else {
      cache.releaseScratch();
    }
    return advance;
  }

  const host: GalaxyFieldHost = {
    ensureFresh(): void {
      renderer.stepIsmMap();
    },

    plan(input): FieldPlanResult {
      const anchor = input.views[0];
      if (!tuning || !anchor) return EMPTY;
      // The same fade `deriveFieldFrameLanes` puts in the young header.
      const youngFade = youngDiscFade(anchor.eye, tuning.geometry.outerRadius, {
        gone: tuning.render.youngDiscFadeGone,
        full: tuning.render.youngDiscFadeFull,
      });
      const direct = planFieldFrame(renderer.hiiSegments, deps.targetIds, youngFade, false);
      const { served, wake } = advanceCache(input, tuning, direct);
      return {
        plan: served
          ? planFieldFrame(renderer.hiiSegments, deps.targetIds, youngFade, true)
          : direct,
        cacheWake: wake,
      };
    },

    encode(encoder, plan, camera, exposure, targets, timestampWrites): void {
      if (!tuning) return;
      const { render } = tuning;
      if (plan.fromCache.length > 0) {
        cache.encodeResample(encoder, {
          tiers: plan.fromCache,
          camera,
          emissionGain: emissionGain(tuning, exposure),
          targets,
          timestampWrites,
        });
      }
      renderer.encode(encoder, plan, targets, {
        camera,
        view: deriveFieldFrameLanes({
          camera,
          exposure,
          dustReachR: renderer.dustHeaderLanes.reachR,
          outerRadius: tuning.geometry.outerRadius,
          render,
        }),
        render,
        youngStars: youngStars(tuning),
        timestampWrites,
      });
    },

    setTuning(next): void {
      // Only a moved grid invalidates a cached map: content one rebuild stale
      // over the same grid is kept (see `dropIfGridMoved`).
      if (next.geometry !== tuning?.geometry) {
        readbacks.dropIfGridMoved(ismMapGridRadius(next.geometry));
      }
      tuning = next;
      renderer.setMixture({
        geometry: next.geometry,
        fieldTuning: next.field,
        seed: next.seed,
        extras: next.extras,
        sigmaDerivTexels: next.render.orientationSigmaDerivTexels,
        sigmaIntegTexels: next.render.orientationSigmaIntegTexels,
        orientationViewWanted: next.render.debugViews.orientation > 0,
      });
    },

    destroy(): void {
      readbacks.cancel();
      cache.release();
      renderer.dispose();
    },
  };

  const cacheStatus = (): FieldCacheStatus => {
    const { built, candidate } = cacheState;
    const building = built < cacheSteps.length ? 'building' : 'ready';
    return {
      phase: built > 0 ? building : candidate ? 'settling' : 'direct',
      built,
      steps: cacheSteps.length,
      bytes: cache.bytes,
    };
  };

  return { host, debug: { renderer, readbacks, cacheStatus } };
}
