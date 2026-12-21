/**
 * encodeAtmosphereAerialPerspective — the per-frame froxel-volume bake for the
 * one body whose shell encloses the camera: the frame's ONLY write of that body's
 * shell uniform record, from `bodyRowSlabs`' `insideAtmosphere` row, so the same
 * `slab.vp` the apply draw reads. No inside body ⇒ no pass, no timing claim. An
 * open line whose body `drawsAtmosphere` culls bakes nothing too, and a camera
 * high enough that the apply reads the shell alone writes the record but no volume.
 */

import type { PassState } from '../../../../../@types/engine/frame/PassState';
import type { EncodeFn } from '../../../../../@types/rendering/EncodeFn';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { ensureAtmosphereBaked } from './ensureAtmosphereBaked';
import { dispatchAerialBake } from '../dispatch/dispatchAerialBake';
import { writeAerialPerspectiveUniforms } from '../../utils/writeAerialPerspectiveUniforms';
import type { FrameView } from '../../../../../@types/engine/frame/FrameView';
import type { ClaimTimestampWrites } from '../../../../../@types/gpu/timing/ClaimTimestampWrites';
import { atmosphereEntry } from '../../present/atmosphereEntry';
import { drawsAtmosphere } from '../../present/drawsAtmosphere';
import { aerialBakeIsRead } from '../../present/aerialBakeIsRead';
import { atmosphereShellUniforms } from '../../present/atmosphereShellUniforms';
import { bodyRowSlabs } from '../../../../../services/engine/frame/bodyRowSlabs';

export const encodeAtmosphereAerialPerspective: EncodeFn<
  AtmosphereDef,
  [ctx: FrameView, state: PassState, claimTimestampWrites?: ClaimTimestampWrites]
> = (encoder, atmosphere, ctx, state, claimTimestampWrites) => {
  const insideRows = bodyRowSlabs(ctx).insideAtmosphere;
  if (insideRows.length === 0) return;

  // Same slab resolver as the render line (`aerialPerspectivePass`'s row), so
  // bake and apply share one `slab.vp`.
  const row = ctx.slabs[insideRows[0]!]!;
  if (row.frame.kind !== 'body-m') return;
  const hostId = row.frame.hostId;
  // The apply's own gate (`aerialPerspectivePass`), so a bake never lands without its apply.
  if (!drawsAtmosphere(hostId, ctx, state)) return;
  const entry = atmosphereEntry(hostId, ctx, state);
  if (entry === null || !entry.inside) return;
  // Before the uniforms (they need the body's resources) and before any pass this encode opens;
  // the apply reads the transmittance LUT even when the volume bake is skipped.
  ensureAtmosphereBaked(encoder, atmosphere, entry.body.id);
  writeAerialPerspectiveUniforms(
    atmosphere,
    entry.body.id,
    atmosphereShellUniforms(atmosphere, entry, row, ctx, state),
  );
  if (!aerialBakeIsRead(entry)) return;

  const pass = encoder.beginComputePass({
    label: 'atmosphere-aerial-bake',
    ...(claimTimestampWrites?.() ?? {}),
  });
  dispatchAerialBake(pass, atmosphere, entry.body.id);
  pass.end();
};
