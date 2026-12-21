import { describe, expect, it } from 'vitest';
import { vertexLayoutOf } from '../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import { writeVertices } from '../../../src/utils/gpu/writeVertices';
import GLINT from '../../../src/services/gpu/shaders/bodies/bodyGlint/vertex.wesl?static';
import STAR_PICK from '../../../src/services/gpu/shaders/bodies/starPointPick.wesl?static';

function recordingDevice() {
  const writes: { offset: number; bytes: ArrayBuffer }[] = [];
  const device = {
    queue: {
      writeBuffer: (_b: GPUBuffer, offset: number, data: Float32Array, at = 0, size?: number) => {
        const view = data.subarray(at, size === undefined ? undefined : at + size);
        writes.push({ offset, bytes: view.slice().buffer });
      },
    },
  } as unknown as GPUDevice;
  return { device, writes };
}
const BUFFER = {} as GPUBuffer;
const GLINTS = vertexLayoutOf(GLINT, 'vs', { stepMode: 'instance' });

describe('writeVertices', () => {
  it('interleaves the named columns at the generated offsets', () => {
    const { device, writes } = recordingDevice();
    writeVertices(
      device,
      BUFFER,
      GLINTS,
      { position: [1, 2, 3, 4, 5, 6], color: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], brightness: [7, 8] },
      2,
    );
    expect([...new Float32Array(writes[0]!.bytes)]).toEqual([
      1,
      2,
      3,
      expect.closeTo(0.1),
      expect.closeTo(0.2),
      expect.closeTo(0.3),
      7,
      4,
      5,
      6,
      expect.closeTo(0.4),
      expect.closeTo(0.5),
      expect.closeTo(0.6),
      8,
    ]);
    expect(writes[0]!.offset).toBe(0);
  });

  it('writes u32 inputs as integers and places a later run at its record offset', () => {
    const { device, writes } = recordingDevice();
    const points = vertexLayoutOf(STAR_PICK, 'vs', { stepMode: 'instance' });
    writeVertices(
      device,
      BUFFER,
      points,
      { posRelCamMpc: [1, 2, 3], packedId: [0xffffffff] },
      1,
      3,
    );
    const words = new Uint32Array(writes[0]!.bytes);
    expect(words[3]).toBe(0xffffffff);
    expect(writes[0]!.offset).toBe(3 * points.layout.arrayStride);
  });

  it('is a type error to leave out, add or misname a column', () => {
    const { device } = recordingDevice();
    const ok = { position: [], color: [], brightness: [] };
    const { brightness: _left, ...missing } = ok;
    const calls = [
      // @ts-expect-error brightness is missing
      () => writeVertices(device, BUFFER, GLINTS, missing, 0),
      // @ts-expect-error `tint` is not an input of the buffer
      () => writeVertices(device, BUFFER, GLINTS, { ...ok, tint: [] }, 0),
    ];
    expect(calls).toHaveLength(2);
  });
});
