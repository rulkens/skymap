/** The mcpm kernels as data: bind-group layouts and the pipeline specs that vary with the grid element. */
import type { ComputePipelineSpec } from '../../../shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { ShaderSource } from '../../../shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutOf } from '../../../shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import propagateSource from '../../../../src/services/gpu/shaders/mcpm/propagate.wesl?static';
import decaySource from '../../../../src/services/gpu/shaders/mcpm/decay.wesl?static';
import histogramSource from '../../../../src/services/gpu/shaders/mcpm/histogram.wesl?static';
import traceFlushSource from '../../../../src/services/gpu/shaders/mcpm/traceFlush.wesl?static';
import type { GridElement } from '../../@types/grid/GridElement';
import { specializeGridElement } from './specializeGridElement';

// The layouts are read from the shaders (group 1 is io.wesl's slot contract, each kernel
// reaching a subset), never 'auto': it dedupes entries, and the deposit ping-pong needs two
// bind groups that differ only in which buffer sits at slot 0.
export const MCPM_UNIFORM_LAYOUT = bindGroupLayoutOf(propagateSource, 0);
export const PROPAGATE_LAYOUT = bindGroupLayoutOf(propagateSource, 1);
export const DECAY_LAYOUT = bindGroupLayoutOf(decaySource, 1);
export const TRACE_FLUSH_LAYOUT = bindGroupLayoutOf(traceFlushSource, 1);
// histogram.wesl's group(0) is McpmUniforms, reused as-is — a second @group(0)@binding(0)
// uniform does not link. group(2) is its own set: the sampleRandomly flag plus the
// histogram-counts/densities buffers, never io.wesl's group(1) contract.
export const HISTOGRAM_STORAGE_LAYOUT = bindGroupLayoutOf(histogramSource, 1);
export const HISTOGRAM_OWN_LAYOUT = bindGroupLayoutOf(histogramSource, 2);

/** The pipelines whose WGSL or constants depend on the device's grid element. */
export function mcpmPipelineSpecs(element: GridElement) {
  const specialized = (source: ShaderSource): ShaderSource => ({
    label: source.label,
    code: specializeGridElement(source.code, element),
  });
  // Raw, not specialised: propagate reaches the grids only as gridWords.wesl's u32 words,
  // so it has no GridElem alias to rewrite; GRID_ELEM_PACKED carries the element instead.
  const propagate = (label: string, constants: Record<string, number>): ComputePipelineSpec => ({
    label,
    layout: [MCPM_UNIFORM_LAYOUT, PROPAGATE_LAYOUT],
    compute: {
      module: propagateSource,
      entryPoint: 'cs',
      constants: { ...constants, GRID_ELEM_PACKED: element === 'f16' ? 1 : 0 },
    },
  });
  return {
    propagate: propagate('mcpm-propagate', {}),
    // Frozen-deposit mode's propagate, which senses the deposit and never writes it.
    propagateFrozen: propagate('mcpm-propagate-frozen', { FROZEN_DEPOSIT: 1 }),
    decay: {
      label: 'mcpm-decay',
      layout: [MCPM_UNIFORM_LAYOUT, DECAY_LAYOUT],
      compute: { module: specialized(decaySource), entryPoint: 'cs' },
    } satisfies ComputePipelineSpec,
    traceFlush: {
      label: 'mcpm-trace-flush',
      layout: [MCPM_UNIFORM_LAYOUT, TRACE_FLUSH_LAYOUT],
      compute: { module: specialized(traceFlushSource), entryPoint: 'cs' },
    } satisfies ComputePipelineSpec,
    // histogram.wesl transitively imports io::trace (via grid::loadTrace), so it needs the
    // same GridElem specialization as decay despite declaring no GridElem storage itself.
    histogram: {
      label: 'mcpm-histogram',
      layout: [MCPM_UNIFORM_LAYOUT, HISTOGRAM_STORAGE_LAYOUT, HISTOGRAM_OWN_LAYOUT],
      compute: { module: specialized(histogramSource), entryPoint: 'cs' },
    } satisfies ComputePipelineSpec,
  };
}
