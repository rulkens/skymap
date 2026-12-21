/**
 * flowFieldRenderer — the CF4++ peculiar-velocity flow layer and the engine's one compute-heavy
 * renderer: a shared particle buffer set (`part` / `trail` / `acc`), three compute kernels
 * (`seed` / `advect` / `streamline`) behind one compute layout, and the additive ribbon.
 * The committed cube arrives through `uploadFlowField` into `resources.field`; the dispatch and
 * the draw are `dispatchFlow` / `drawFlowRibbons`, and what carries between frames is `FlowSim`.
 * Design: `docs/superpowers/specs/2026-06-04-flow-field-integration-design.md` (§1, §3, §5).
 *
 * One buffer set for both modes only works because a mode or count change reseeds before the
 * next integrate, so neither mode reads the other's stale state; it halves the footprint (the
 * trail buffer alone is ~26 MB at the top tier). One compute layout, one bind group for all three
 * kernels (the WESL declares `acc` for each, an unused module-scope binding is legal). A dedicated
 * `seed` pass rather than a mutable seed flag keeps one `integratorUniforms` write serving both
 * passes, which removes the writeBuffer/submit race.
 */

import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import type { FlowFieldPipelineOptions } from '../@types/FlowFieldPipelineOptions';
import type { FlowFieldGpu } from '../@types/FlowFieldGpu';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { registry } from '../../../../services/gpu/resources/registry';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { MAX_PARTICLES, TRAIL } from '../data/flowFieldConstants';
import { FLOW_CAM_LAYOUT, FLOW_INTEGRATOR_LAYOUT } from '../data/flowUniformLayouts';
import { FLOW_ADVECT_PIPELINE } from './pipelines/flowAdvectPipeline';
import { flowRibbonPipeline } from './pipelines/flowRibbonPipeline';
import { FLOW_SEED_PIPELINE } from './pipelines/flowSeedPipeline';
import { FLOW_STREAMLINE_PIPELINE } from './pipelines/flowStreamlinePipeline';

export function createFlowFieldRenderer(
  device: GPUDevice,
  opts: FlowFieldPipelineOptions,
): FlowFieldRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'flow',
      specs: {
        seed: FLOW_SEED_PIPELINE,
        advect: FLOW_ADVECT_PIPELINE,
        streamline: FLOW_STREAMLINE_PIPELINE,
        ribbon: flowRibbonPipeline(opts),
      },
      resources: {
        // xyz + age per particle.
        part: storageBuffer('flow-part', MAX_PARTICLES * 16),
        // A ring of (xyz, speed), TRAIL vec4 per particle.
        trail: storageBuffer('flow-trail', MAX_PARTICLES * TRAIL * 16),
        // Advect's carried distance, one f32 per particle (streamline ignores it).
        acc: storageBuffer('flow-acc', MAX_PARTICLES * 4),
        integratorUniforms: uniformBuffer('flow-compPrm', FLOW_INTEGRATOR_LAYOUT.size),
        integratorScratch: scratch(
          'flow-compPrm-scratch',
          () => new Float32Array(FLOW_INTEGRATOR_LAYOUT.size / 4),
        ),
        camUniforms: uniformBuffer('flow-camBuf', FLOW_CAM_LAYOUT.size),
        camScratch: scratch(
          'flow-camBuf-scratch',
          () => new Float32Array(FLOW_CAM_LAYOUT.size / 4),
        ),
        field: registry<string, FlowFieldGpu>('flow-field'),
      },
    }),
  );
}
