/**
 * FrameView — one view of the frame, and what every pass receives as `ctx`.
 * `deriveView` mints it from the frame context and a `ViewSpec`; view fields
 * read `ctx.x`, frame fields `ctx.snapshot.x`. Flat by design: `canvasSize`,
 * `viewSlot`, `viewKind` and `output` are fields, not a `spec` a pass would
 * have to know to reach through.
 */

import type { Mat4 } from 'wgpu-matrix';

import type { OrbitCamera } from '../../camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../camera/projection/ViewFrustum';
import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import type { Size } from '../../rendering/Size';
import type { BodyPoseProvider } from '../camera/BodyPoseProvider';
import type { ReadyFrameContext } from './ReadyFrameContext';
import type { Slab } from './Slab';
import type { ViewKind } from './ViewKind';

export type FrameView = {
  /** This view's name, copied from `ViewSpec.id` — see that field's doc. */
  readonly id: string;
  /** The frame context, BY REFERENCE — every view shares it. NOT `frame`:
   *  that word already means an arm tag and a coordinate frame elsewhere. */
  snapshot: ReadyFrameContext;
  /** THIS view's camera — the frame camera `deriveView` was handed, turned by
   *  this view's spec; the pose-true camera never rides the snapshot. */
  cam: OrbitCamera;
  /** Combined view-projection matrix, computed once per view. */
  vp: Mat4;
  /** Frames since this view last visibly moved (`stillFramesOf`: a quarter pixel against the frame
   *  its run began, eye travel priced as parallax at 1 pc); 0 on the frame it moved and on a view
   *  with no previous derivation (capture faces, pick). A camera riding a moving body counts as
   *  still, as does travel near it that does not turn the view: no use to near-field readers. */
  stillFrames: number;
  /** This view's slab table (`deriveSlabs`) — array position === `Slab.index`. */
  slabs: readonly Slab[];
  /** `snapshot.bodyPose` turned and offset by this view's spec
   *  (`viewBodyPose`) — the SAME closure `slabs` was built from. */
  bodyPose: BodyPoseProvider;
  /** THIS view's target size in backing-store pixels. */
  canvasSize: Size;
  /** Device pixels per CSS pixel: the canvas's backing/CSS ratio (2 on a Retina display),
   *  1 for a capture face. Authored px constants (label sizes, gaps) are CSS px times this. */
  dpr: number;
  /** This view's eye: the camera's, plus the spec's rotated eye offset. */
  drawCamPos: Readonly<Vec3>;
  /** This view's projection as tangents of the half-angles from the view axis
   *  (`spec.frustum`) — the view's definition; `drawPxPerRad` derives from it. */
  frustum: ViewFrustum;
  /** `canvasSize.height / (tanUp − tanDown)` of this view's frustum — pinhole
   *  radian→pixel conversion, and the focal term every renderer's `pxPerRad`
   *  argument carries into the shared camera uniform prefix. */
  drawPxPerRad: number;
  /** Which physical GPU destination this view's draws land in: `0` = the
   *  canvas, a capture row's six faces claim `viewSlotBase … +5`. A roster
   *  renderer keys per-frame writes on this (RENDERER.md #1's write-before-
   *  submit landmine); not a capture test — that's `viewKind`. */
  viewSlot: number;
  /** `'capture'` only on a cubemap face — see `ViewKind`. */
  viewKind: ViewKind;
  /** Where a `swap`-targeted step resolves for THIS view; unset falls back
   *  to the acquired swap-chain view (the canvas view, every mono view). */
  output?: GPUTextureView;
  /** The array layer a render step into a layered target attaches for THIS view
   *  (`ViewSpec.layer`); unset on a view that owns none. */
  layer?: number;
};
