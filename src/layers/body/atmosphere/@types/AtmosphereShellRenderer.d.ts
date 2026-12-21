/**
 * AtmosphereShellRenderer: Earth's in-scatter atmosphere, a translucent shell just
 * outside the cloud shell. Three `rgba16float` LUTs: transmittance then
 * multi-scatter baked once in one encoder, sky-view re-baked when its record moves.
 * The shell draws BOTH walls (`cullMode: 'none'`); the fragment splits duty by
 * `@builtin(front_facing)` and classifies rays by SAMPLED `foreground:0` depth, so
 * its main-view pipelines declare no depth state. One bundle (LUTs, uniform buffers, bind
 * groups) per `paramsById` row, so per-frame writes never share a buffer.
 */

import type { AtmosphereShellDepth } from './AtmosphereShellDepth';
import type { PipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';

export type AtmosphereShellRenderer = Renderer & {
  /**
   * What each method fetches, by the row that calls it; that row declares them. The two
   * startup LUT bakes are not here: they run at create.
   */
  readonly pipelineSpecs: {
    readonly skyView: readonly PipelineSpec[];
    readonly shell: readonly PipelineSpec[];
    readonly probeShell: readonly PipelineSpec[];
    readonly aerialBake: readonly PipelineSpec[];
    readonly aerialApply: readonly PipelineSpec[];
    readonly probeSky: readonly PipelineSpec[];
  };

  /**
   * Regenerate body `bodyId`'s per-frame sky-view LUT into its own texture, as
   * one dispatch into the CALLER's open compute pass (`encodeAtmosphereSkyView`
   * opens it in the frame's prelude, before the foreground render pass). Writes
   * `skyViewUniforms` to that body's `SkyViewParams` buffer first, then
   * dispatches, UNLESS the record matches the one this body's current LUT texture
   * was baked from (sun zenith within a small tolerance, the rest exactly): then the
   * dispatch is skipped (the buffer write is not). A texture `reconcile` recreates has no bake yet, so its first dispatch
   * always bakes. THROWS on an unknown `bodyId` (a programming error — callers
   * only pass `ATMOSPHERE_BODIES` ids, which come from the same table this
   * renderer bundles).
   *
   * The caller owns the pass, so the whole bake bills ONE GPU-timing slot.
   *
   * `skyViewUniforms` is the 16-byte (4 x f32) `SkyViewParams` record, written
   * VERBATIM:
   *   f32 0 viewHeightKm: camera radius from the planet centre in KM; must equal
   *         `|camPosLocal| x atmosphereTopKm` (the LUTs are ratio-parametrised).
   *   f32 1 sunZenithCos: `dot(normalize(camPosLocal), sunDirLocal)`.
   *   f32 2 twilightSoftness: night-limb sun-fade width in mu (cos-zenith).
   *   f32 3 twilightIntensity: brightness gain on the twilight band.
   * Both twilight values come from the body's `AtmosphereParams` row.
   */
  dispatchSkyView(pass: GPUComputePassEncoder, bodyId: string, skyViewUniforms: Float32Array): void;

  /**
   * Upload the host body's ring-alpha strip at binding 4, replacing the 1x1
   * transparent placeholder, so a ring in FRONT of the atmosphere is not darkened
   * by the shell's over-blend. A `bodyId` with no atmosphere bundle is a NO-OP
   * (the ring link is optional by data), unlike `draw`'s throw.
   */
  setRingTexture(bodyId: string, bitmap: ImageBitmap): void;

  /**
   * Draw body `bodyId`'s shell into the open foreground pass as TWO draws:
   * MULTIPLY (extinction of the destination) then ADD (in-scatter); the order is
   * load-bearing. OUTSIDE the atmosphere top only; inside it, use
   * `drawAerialPerspective`. `uniforms` is the 176-byte record from
   * `packAtmosphereUniforms`. THROWS on an unknown `bodyId`.
   *
   * `depth.view` keys the body's bind group, so a new view (after a
   * `renderTargets` reallocation) rebuilds it rather than pointing at a
   * destroyed texture.
   */
  draw(
    pass: GPURenderPassEncoder,
    bodyId: string,
    uniforms: Float32Array,
    depth: AtmosphereShellDepth,
  ): void;

  /**
   * Write the record `draw` takes for an inside-the-shell body: its only write that
   * frame (delegated to `AerialPerspectiveRenderer`).
   */
  writeAerialPerspectiveUniforms(bodyId: string, uniforms: Float32Array): void;

  /**
   * Bake body `bodyId`'s camera-local froxel volumes into the caller's compute
   * pass (delegated to `AerialPerspectiveRenderer`), from the record just written.
   */
  bakeAerialPerspective(pass: GPUComputePassEncoder, bodyId: string): void;

  /**
   * Fog the open pass from inside body `bodyId`'s shell (delegated to
   * `AerialPerspectiveRenderer`). Reads the record `writeAerialPerspectiveUniforms` wrote
   * this frame; `depthView` is `foreground:0`'s depth as a sampled texture.
   */
  drawAerialPerspective(
    pass: GPURenderPassEncoder,
    bodyId: string,
    depthView: GPUTextureView,
  ): void;

  /** The sky into a mesh probe's capture face (`AerialPerspectiveRenderer.drawSky`). */
  drawProbeSky(
    pass: GPURenderPassEncoder,
    bodyId: string,
    uniforms: Float32Array,
    farDepthView: GPUTextureView,
  ): void;

  /**
   * `draw`'s shell into a mesh probe's capture face, for a probe eye OUTSIDE the
   * atmosphere: no scene depth (rays end at the analytic ground sphere), pipelines that
   * carry the face's depth format, and its own uniform buffers and bind group.
   */
  drawProbeShell(
    pass: GPURenderPassEncoder,
    bodyId: string,
    uniforms: Float32Array,
    farDepthView: GPUTextureView,
    viewportPx: Vec2,
  ): void;

  /**
   * Called once per frame with the live tier's sky-view LUT texel size. No-op when
   * unchanged; otherwise every bundle's `skyViewTex` is recreated, `shellBindGroup`
   * is nulled and rebuilt lazily at the next draw (it also binds a depth view), and
   * the aerial renderer's apply entries are rebound.
   */
  reconcile(config: { readonly skyViewLutSize: readonly [number, number] }): void;
};
