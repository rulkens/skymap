/**
 * atmosphereShellPass — the in-scatter atmosphere: a proxy sphere at the atmosphere-TOP
 * radius in the depth-bearing `foreground:0` target, OUTSIDE the shell only. A camera it
 * encloses is `aerial-perspective`'s; exactly one of the two draws per body per frame or the
 * in-scatter doubles. Expanded to one step per body-m row, so `enabled`/`draw` run PER BODY on
 * `view.slab.frame.hostId`. Non-pickable (a translucent halo), so no `drawPick`.
 */

import type { ContentPass } from '../../../../@types/engine/frame/ContentPass';
import { defineContentPass } from '../../../../services/engine/frame/defineContentPass';
import type { BodyRuntime } from '../../@types/BodyRuntime';
import { atmosphereEntry } from '../present/atmosphereEntry';
import { drawsAtmosphere } from '../present/drawsAtmosphere';
import { drawAtmosphereShell } from '../render/draw/drawAtmosphereShell';
import { atmosphereShellUniforms } from '../present/atmosphereShellUniforms';
import { sampledDepthBinding } from '../../../../services/engine/frame/sampledDepthBinding';

export function atmosphereShellPass(runtime: BodyRuntime): ContentPass {
  return defineContentPass({
    name: 'atmosphere-shell',

    drawRenderers: () => ({ atmosphere: runtime.atmosphereRenderer }),

    enabled(state, ctx, view) {
      if (view.slab.frame.kind !== 'body-m') return false;
      const bodyId = view.slab.frame.hostId;
      return (
        drawsAtmosphere(bodyId, ctx, state) && atmosphereEntry(bodyId, ctx, state)?.inside === false
      );
    },

    draw(pass, view, ctx, state, { atmosphere }) {
      if (view.slab.frame.kind !== 'body-m') return;
      const bodyId = view.slab.frame.hostId;
      const entry = atmosphereEntry(bodyId, ctx, state);
      if (entry === null) return;
      // Every ray the fragment classifies ends at the depth this row's opaque passes stamped.
      drawAtmosphereShell(
        pass,
        atmosphere,
        entry.body.id,
        atmosphereShellUniforms(atmosphere, entry, view.slab, ctx, state),
        {
          ...sampledDepthBinding(view.sampledDepth, ctx.bodyPose, ctx.snapshot.renderTargets),
          viewportPx: view.viewportPx,
          // The fragment marches in atmosphere-top units; the depth reconstructs km.
          kmToLocal: 1 / entry.params.atmosphereTopKm,
        },
      );
    },
  });
}
