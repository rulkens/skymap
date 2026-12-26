import { fake } from '../../../../helpers/fake';
import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createLocalBubbleRenderer } from '../../../../../src/layers/localBubble/shell/render/localBubbleRenderer';
import { uploadLocalBubbleMesh } from '../../../../../src/layers/localBubble/shell/render/jobs/uploadLocalBubbleMesh';
import { ready } from '../../../../../src/services/gpu/ready';
import type { ShellMesh } from '../../../../../src/layers/localBubble/@types/ShellMesh';

import { localBubblePass } from '../../../../../src/layers/localBubble/shell/passes/localBubblePass';
import { STRONG_RECESSION } from '../../../../../src/data/strongRecession';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import type { LocalBubbleRuntime } from '../../../../../src/layers/localBubble/@types/LocalBubbleRuntime';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';

// Inside the shell's distance window (full from 1 to 4 kpc), so only the value moves.
const VIEW = fake<SlabView>({
  vp: new Float32Array(16),
  camPos: [2 * SCALE_UNITS.KPC_TO_MPC, 0, 0],
});
const STATE = fake<EngineState>({ settings: { localBubble: { intensity: 1 } } });

const MESH = fake<ShellMesh>({
  dtype: 'f32',
  frame: 'galactic',
  centrePc: [0, 0, 0],
  positions: new Float32Array(4),
  normals: new Float32Array(4),
  indices: new Uint32Array([0, 0, 0]),
});

/** The shell's opacity word as the pass uploads it. */
async function opacityAt(focusBlend: number): Promise<number> {
  const device = fakeGpuDevice();
  const renderer = createLocalBubbleRenderer(device, { targetFormat: 'rgba16float' });
  await compiled(device, ...Object.values(renderer.pipelines));
  await uploadLocalBubbleMesh(renderer, MESH);
  const runtime = fake<LocalBubbleRuntime>({ renderer, slot: { current: () => MESH } });
  const ctx = fake<FrameView>({ snapshot: { focusBlend, focusPickId: null } });
  const { pass } = fakeRenderPass(device);
  localBubblePass(runtime).draw({
    pass,
    view: VIEW,
    ctx,
    state: STATE,
    renderers: { bubble: ready(device, renderer)! },
    fade: 1,
    sampled: {},
    sampledDepth: null,
  });
  const uniforms = device.calls.writeBuffer.find((w) => w.buffer === renderer.resources.uniforms)!;
  return (uniforms.data as Float32Array)[39]!;
}

describe('localBubblePass draw', () => {
  it('draws at the handed value times its recession', async () => {
    const full = await opacityAt(0);
    expect(full).toBeGreaterThan(0);
    expect(await opacityAt(1)).toBeCloseTo(full * STRONG_RECESSION);
  });
});
