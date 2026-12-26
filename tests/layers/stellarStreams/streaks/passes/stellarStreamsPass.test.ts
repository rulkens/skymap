import { fake } from '../../../../helpers/fake';
import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { ready } from '../../../../../src/services/gpu/ready';
import { createStellarStreamsRibbonPickRenderer } from '../../../../../src/layers/stellarStreams/streaks/render/stellarStreamsRibbonPickRenderer';
import { uploadStellarStreamRibbons } from '../../../../../src/layers/stellarStreams/streaks/render/jobs/uploadStellarStreamRibbons';
import { GD_1, SAGITTARIUS } from '../../fixtures/streamMeta';

import { stellarStreamsPass } from '../../../../../src/layers/stellarStreams/streaks/passes/stellarStreamsPass';
import { initialState } from '../../../../../src/layers/stellarStreams/state/stellarStreams/initialState';
import { packPickWord } from '../../../../../src/data/selectionEncoding';
import type { StellarStreamsRuntime } from '../../../../../src/layers/stellarStreams/@types/StellarStreamsRuntime';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';

const PICK_CODE = 9;
const STATE = fake<PassState>({ settings: { stellarStreams: initialState } });
const VIEW = fake<SlabView>({
  slab: { vp: new Float64Array(16) },
  camPos: [0, 0, 0],
  viewportPx: [8, 8],
});
const ctxOf = (focusPickId: number | null) =>
  fake<FrameView>({
    drawPxPerRad: 1000,
    snapshot: { focusPickId, focusBlend: focusPickId === null ? 0 : 1 },
  });

/** The focused-stream run the pick drew: [vertexCount, instanceCount, firstVertex, firstInstance]. */
async function pickedDraw(focusPickId: number | null): Promise<readonly number[] | undefined> {
  const device = fakeGpuDevice();
  const ribbonPick = createStellarStreamsRibbonPickRenderer(device);
  await compiled(device, ...Object.values(ribbonPick.pipelines));
  const meta = [SAGITTARIUS, GD_1];
  await uploadStellarStreamRibbons(ribbonPick, meta);
  const runtime = fake<StellarStreamsRuntime>({
    ribbonPick,
    pickCode: PICK_CODE,
    meta: () => meta,
  });
  const { pass, commands } = fakeRenderPass(device);
  stellarStreamsPass(runtime).drawPick!({
    pass,
    view: VIEW,
    ctx: ctxOf(focusPickId),
    state: STATE,
    renderers: {
      ribbons: ready(device, ribbonPick)!,
    },
    fade: 1,
  });
  return commandsNamed(commands, 'draw')[0]?.args as number[] | undefined;
}

describe('stellarStreamsPass picking', () => {
  it('stamps every ribbon at rest, and only the focused stream’s under its focus', async () => {
    expect(await pickedDraw(null)).toEqual([4, 3, 0, 0]);
    expect(await pickedDraw(packPickWord(PICK_CODE, 1))).toEqual([4, 1, 0, 2]);
  });

  it('stamps none while another kind’s focus recedes the streams', async () => {
    expect(await pickedDraw(packPickWord(PICK_CODE + 1, 1))).toBeUndefined();
  });
});
