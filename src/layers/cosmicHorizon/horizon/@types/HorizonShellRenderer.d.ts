/**
 * HorizonShellRenderer — public handle for the observable-universe
 * horizon-shell pass.  Draws a translucent sphere centred at the world
 * origin (the catalog observer) with a Fresnel-rim fragment shader,
 * marking the comoving radius to the cosmic particle horizon.
 *
 * A single, world-anchored impostor.
 * Rather than a tessellated mesh — which suffers fp32 dropouts at the
 * 14-Gpc shell radius — the shell is one fullscreen quad whose fragment
 * stage intersects each per-pixel view ray with the sphere analytically,
 * so the silhouette is pixel-perfect and tracks the camera's orbit.
 */

import type { OrbitCamera } from '../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../@types/camera/projection/ViewFrustum';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type HorizonShellRenderer = {
  /** Human-readable identifier (`'horizonShellRenderer'`). */
  readonly label: string;
  /**
   * Issue the fullscreen-quad draw.  Encodes the uniform write and a
   * single `draw(6, 1)` call.  The shell is a sphere of fixed radius
   * (the comoving particle-horizon distance) centred at the world
   * origin, intersected analytically per-pixel; the view rays come from
   * `cam`'s basis spanned by `frustum` (the view's, so they match its `vp`).
   *
   * `fadeAlpha` in `[0, 1]` is the pass's handed fade (the switch times the
   * reach band in `visibility.ts`); the fragment shader multiplies it into
   * the additive contribution so the shell ramps in with pull-back.
   */
  draw(pass: GPURenderPassEncoder, cam: OrbitCamera, frustum: ViewFrustum, fadeAlpha: number): void;
  /** Every pipeline `draw` fetches. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  /** Release the GPU buffers backing the uniform block. */
  destroy(): void;
};
