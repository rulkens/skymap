/**
 * Type-level guards for the renderer contract. Nothing runs: `@ts-expect-error` lines fail
 * `npm run typecheck` the day the error they pin goes away.
 */

import { describe, it } from 'vitest';
import type { DrawFn } from '../../../src/@types/rendering/DrawFn';
import type { Ready } from '../../../src/@types/rendering/Ready';
import type { Renderer } from '../../../src/@types/rendering/Renderer';
import { createRenderer } from '../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../src/services/gpu/rendererDef';
import { uniformBuffer } from '../../../src/services/gpu/resources/uniformBuffer';
import { trivialPipelineSpec } from '../../helpers/gpu/trivialPipelineSpec';

const def = rendererDef({
  label: 'guard',
  pipelines: { main: trivialPipelineSpec('guard') },
  resources: { ubo: uniformBuffer('ubo', 16) },
});
type Def = typeof def;

describe('renderer contract types', () => {
  it('compiles only the well-formed uses', () => {
    // Compile-time only: the body is never called.
    void typeChecks;
  });
});

function typeChecks() {
  {
    // A key beyond label / specs / resources is an error.
    rendererDef({
      label: 'x',
      pipelines: {},
      resources: {},
      // @ts-expect-error an extra key
      state: { n: 1 },
    });
    const extra = { label: 'x', specs: {}, resources: {}, methods: {} };
    // @ts-expect-error an extra key, even on a variable
    rendererDef(extra);

    // Only createRenderer makes a Renderer.
    // @ts-expect-error a hand-built object is not a Renderer
    const forged: Renderer<Def> = {
      label: 'x',
      device: null as never,
      pipelines: def.pipelines,
      resources: { ubo: null as never },
    };
    void forged;

    // A function needing pipelines cannot be handed a bare Renderer.
    const draw: DrawFn<Def, []> = () => undefined;
    const renderer = createRenderer(null as never, def);
    const needsReady = (r: Ready<Def>) => draw(null as never, r);
    // @ts-expect-error a Renderer has no pipelines
    needsReady(renderer);
  }
}
