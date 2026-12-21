import { describe, it, expect, vi } from 'vitest';
import { dispatchFlow } from '../../../../../../src/layers/flow/streamlines/render/dispatch/dispatchFlow';
import { createFlowSim } from '../../../../../../src/layers/flow/streamlines/utils/createFlowSim';
import { FLOW_INTEGRATOR_LAYOUT } from '../../../../../../src/layers/flow/streamlines/data/flowUniformLayouts';
import { INITIAL_SETTINGS } from '../../../../../../src/state/settings/initialSettings';

function makeFlow(withField: boolean) {
  const passes: { pipeline?: unknown }[] = [];
  const encoder = {
    beginComputePass: vi.fn(() => {
      const record: { pipeline?: unknown } = {};
      passes.push(record);
      return {
        setPipeline: (p: unknown) => (record.pipeline = p),
        setBindGroup: vi.fn(),
        dispatchWorkgroups: vi.fn(),
        end: vi.fn(),
      };
    }),
  } as unknown as GPUCommandEncoder;
  const pipelines = { seed: 'seed', advect: 'advect', streamline: 'streamline' };
  const flow = {
    device: { queue: { writeBuffer: vi.fn() } },
    pipelines,
    resources: {
      field: new Map(withField ? [['field', { computeGroup: {} }]] : []),
      integratorUniforms: {},
      integratorScratch: new Float32Array(FLOW_INTEGRATOR_LAYOUT.size / 4),
    },
  } as never;
  return { flow, encoder, passes };
}

describe('dispatchFlow', () => {
  it('does nothing until a cube is uploaded', () => {
    const { flow, encoder } = makeFlow(false);
    dispatchFlow(encoder, flow, createFlowSim(), INITIAL_SETTINGS.flow, 0);
    expect(encoder.beginComputePass).not.toHaveBeenCalled();
  });

  it('seeds once per arm, then only the settings mode integrator', () => {
    const { flow, encoder, passes } = makeFlow(true);
    const sim = createFlowSim();
    sim.reseed.arm();
    const settings = { ...INITIAL_SETTINGS.flow, mode: 'streamline' as const };
    dispatchFlow(encoder, flow, sim, settings, 0);
    dispatchFlow(encoder, flow, sim, settings, 16);
    expect(passes.map((p) => p.pipeline)).toEqual(['seed', 'streamline', 'streamline']);
    expect(sim.frame).toBe(2);
  });
});
