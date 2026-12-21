import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { createMilkyWayPickRenderer } from '../../../../../src/layers/milkyWay/picking/render/milkyWayPickRenderer';
import { MILKY_WAY_CENTER_WORLD } from '../../../../../src/data/milkyWay/galacticCenter';
import { MILKY_WAY_RADIUS_MPC } from '../../../../../src/data/milkyWay/milkyWayRadiusMpc';
import { MILKY_WAY_PICK_MIN_SIZE_PX } from '../../../../../src/layers/milkyWay/picking/data/milkyWayPickMinSizePx';

// Not a catalog value: the uniform must carry what the caller passes.
const PICK_CODE = 37;

// Null-device pattern, mirrors structureMarkerRenderer.test.ts.  The GPU-
// backed pick round-trip (a click at the galactic centre decodes to
// 'milkyWay') is covered by the DoD manual smoke test — the existing
// pick-renderer harness exercises only the null/stub device, so a
// decode-from-texture unit test is not feasible here.
const newRenderer = () => {
  const ctx = {
    device: null as unknown as GPUDevice,
    context: null as unknown as GPUCanvasContext,
    format: 'rgba16float' as GPUTextureFormat,
    canvas: null as unknown as HTMLCanvasElement,
    hdrCapable: false,
  };
  return createMilkyWayPickRenderer(ctx, false, PICK_CODE);
};

function ctxOf(device: GPUDevice) {
  return {
    device,
    context: null as unknown as GPUCanvasContext,
    format: 'rgba16float' as GPUTextureFormat,
    canvas: null as unknown as HTMLCanvasElement,
    hdrCapable: false,
  };
}

describe('milkyWayPickRenderer (null device)', () => {
  it('constructs under a null device', async () => {
    const r = newRenderer();
    expect(r).toBeDefined();
    // pickMilkyWay / destroy are callable no-ops with no GPU device.
    expect(() =>
      r.pickMilkyWay(
        null as unknown as GPURenderPassEncoder,
        new Float32Array(16),
        [1280, 720],
        [0, 0, 0],
        500,
      ),
    ).not.toThrow();
    expect(() => r.destroy()).not.toThrow();
  });
});

describe('milkyWayPickRenderer (stub device)', () => {
  it('writes the FULLY STATIC uniform once at construction: centre + source code + radiusMpc + minSizePx', async () => {
    // The @group(2) uniform carries only physical scene constants — the
    // apparent size is derived in the vertex shader from the caller's
    // camera uniforms — so ONE construction-time write must cover the
    // buffer's whole lifetime.
    const device = fakeGpuDevice();
    const writeBufferCalls = device.calls.writeBuffer;
    createMilkyWayPickRenderer(ctxOf(device), false, PICK_CODE);

    expect(writeBufferCalls).toHaveLength(1);
    const { offset, data } = writeBufferCalls[0]!;
    expect(offset).toBe(0);

    const bytes = data as ArrayBuffer;
    expect(bytes.byteLength).toBe(32);
    const f32 = new Float32Array(bytes);
    const u32 = new Uint32Array(bytes);
    // vec3 centre at bytes 0..11.
    expect(f32[0]).toBeCloseTo(MILKY_WAY_CENTER_WORLD[0]);
    expect(f32[1]).toBeCloseTo(MILKY_WAY_CENTER_WORLD[1]);
    expect(f32[2]).toBeCloseTo(MILKY_WAY_CENTER_WORLD[2]);
    // u32 pick code at byte 12.
    expect(u32[3]).toBe(PICK_CODE);
    // f32 disc world radius at byte 16 — the value the vertex shader
    // projects to apparent pixels.
    expect(f32[4]).toBeCloseTo(MILKY_WAY_RADIUS_MPC);
    // f32 apparent-size floor at byte 20 — the scene constant that replaced
    // the galaxy size slider's pick-widened point size.
    expect(f32[5]).toBe(MILKY_WAY_PICK_MIN_SIZE_PX);
  });

  it('pickMilkyWay self-binds @group(0): packs the camera into its OWN buffer', async () => {
    // pickMilkyWay must pack the pick-time camera into its own buffer and
    // bind @group(0) itself. Dropping the upload + slot-0 bind leaves the
    // pass with an unbound camera group — a validation error that silently
    // drops the whole pick submit.
    const device = fakeGpuDevice();
    const writeBufferCalls = device.calls.writeBuffer;
    const r = createMilkyWayPickRenderer(ctxOf(device), false, PICK_CODE);
    await compiled(device, ...r.pipelineSpecs);

    writeBufferCalls.length = 0; // discard the construction write
    const pass = device.createCommandEncoder().beginRenderPass({ colorAttachments: [] });
    r.pickMilkyWay(pass, new Float32Array(16), [1280, 720], [1, 2, 3], 500);

    // Exactly one upload — the packed 96-byte camera image, at offset 0.
    expect(writeBufferCalls).toHaveLength(1);
    expect(writeBufferCalls[0]!.offset).toBe(0);
    expect((writeBufferCalls[0]!.data as ArrayBufferView).byteLength).toBe(96);

    // Slot 0 is bound by THIS draw (self-bind), alongside the dummy fade (1)
    // and the static MW uniform (2).
    // The fake pass also rejects a bind group that does not fit the explicit pipeline layout.
    const { commands } = device.calls.passes[0]!;
    const slots = commands.filter((c) => c.method === 'setBindGroup').map((c) => c.args[0]);
    expect(slots).toEqual([0, 1, 2]);
    expect(commands.find((c) => c.method === 'draw')!.args).toEqual([6, 1]);
  });
});
