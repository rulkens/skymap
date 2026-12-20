/**
 * instancedQuadRenderer factory tests.
 *
 * Focuses on the structural choices the factory makes from its config
 * (bind-group-layout shape, capacity strategy, destroy invariants)
 * rather than on draw-time correctness — full pixel verification
 * requires a real WebGPU device and lives in the manual visual
 * smoke-test pass at PR review time.
 *
 * Runs on `fakeGpuDevice()`, whose `calls` record the descriptors the factory
 * passed in.
 */

import { describe, it, expect, vi } from 'vitest';
import {
  createInstancedQuadRenderer,
  UNIFORM_BYTES,
} from '../../../../../../src/layers/galaxyCatalog/disks/quad/render/instancedQuadRenderer';
import {
  BYTES_PER_INSTANCE,
  FLOATS_PER_INSTANCE,
} from '../../../../../../src/layers/galaxyCatalog/disks/quad/render/instancedQuadPipelines';
import { fakeGpuDevice } from '../../../../../helpers/gpu/fakeGpuDevice';
import type { GpuContext } from '../../../../../../packages/shared/src/@types/rendering/GpuContext';

// Stub shared focus bind group passed into draw(). The factory only binds
// it (setBindGroup) — never introspected — so {} is enough.
const FOCUS_BIND_GROUP = {} as unknown as GPUBindGroup;

/** A fake device whose buffers record their `destroy()` by creation index. */
function makeStubContext() {
  const device = fakeGpuDevice();
  const bufferDestroyed: number[] = []; // indexes into calls.createBuffer
  const create = device.createBuffer.bind(device);
  device.createBuffer = (desc) => {
    const buffer = create(desc);
    const idx = device.calls.createBuffer.length - 1;
    buffer.destroy = () => void bufferDestroyed.push(idx);
    return buffer;
  };
  const calls = Object.assign(device.calls, { bufferDestroyed });

  const ctx: GpuContext = {
    device,
    context: null as unknown as GPUCanvasContext,
    format: 'rgba16float',
    canvas: null as unknown as HTMLCanvasElement,
    hdrCapable: false,
  };

  return { ctx, calls };
}

describe('createInstancedQuadRenderer', () => {
  describe('bind-group layout shape', () => {
    it('builds a 3-binding BGL when atlas is configured', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        atlas: {},
        capacity: { kind: 'fixed', max: 256 },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });

      // Exactly one BGL created — the factory builds it explicitly
      // (NOT via `layout: 'auto'`, per the WebGPU layout-auto trap).
      expect(calls.createBindGroupLayout.map((d) => d.label)).toEqual([
        'quad-atlas-bgl',
        'focusUniforms-bgl',
      ]);
      const bgl = calls.createBindGroupLayout[0]!;
      const entries = bgl.entries as ReadonlyArray<GPUBindGroupLayoutEntry>;
      expect(entries).toHaveLength(3);
      expect(entries[0]!.binding).toBe(0);
      expect(entries[1]!.binding).toBe(1);
      expect(entries[2]!.binding).toBe(2);
      // Texture + sampler bindings are FRAGMENT-only — the vertex stage
      // never samples.
      expect(entries[1]!.visibility).toBe(GPUShaderStage.FRAGMENT);
      expect(entries[2]!.visibility).toBe(GPUShaderStage.FRAGMENT);
    });

    it('builds a 1-binding BGL when atlas is omitted', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });

      expect(calls.createBindGroupLayout.map((d) => d.label)).toEqual([
        'quad-bgl',
        'focusUniforms-bgl',
      ]);
      const entries = calls.createBindGroupLayout[0]!
        .entries as ReadonlyArray<GPUBindGroupLayoutEntry>;
      expect(entries).toHaveLength(1);
      expect(entries[0]!.binding).toBe(0);
    });

    it('honours uniformVisibility config when overridden', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
        // ProceduralDiskRenderer's BGL pre-Spec-G — preserve the
        // VERTEX|FRAGMENT visibility on binding 0 even though only
        // the vertex stage actually reads the uniform.
        uniformVisibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
      });

      const entries = calls.createBindGroupLayout[0]!
        .entries as ReadonlyArray<GPUBindGroupLayoutEntry>;
      expect(entries[0]!.visibility).toBe(GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    });
  });

  describe('atlas binding', () => {
    it('prebuilds the bind group at construction when no atlas (no late binding)', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      // Bind group built immediately, not waiting for a `bindAtlas`
      // call (there is no atlas to bind).
      expect(calls.createBindGroup).toHaveLength(1);
    });

    it('defers bind-group creation until bindAtlas is called when atlas is configured', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        atlas: {},
        capacity: { kind: 'fixed', max: 16 },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      expect(calls.createBindGroup).toHaveLength(0);

      const fakeView = {} as GPUTextureView;
      r.bindAtlas!(fakeView);
      expect(calls.createBindGroup).toHaveLength(1);
      const desc = calls.createBindGroup[0]!;
      const entries = desc.entries as ReadonlyArray<GPUBindGroupEntry>;
      expect(entries).toHaveLength(3);
      expect(entries[1]!.resource).toBe(fakeView);
    });
  });

  describe('hi-res array binding (texturedDisk consumer)', () => {
    // When `atlas.hiResArray === true` the BGL exposes an optional
    // `texture_2d_array` + sampler pair at bindings 3 + 4. Consumers
    // that don't sample the array (texturedQuad, proceduralDisk) keep
    // their 1- and 3-entry BGL shapes unchanged.

    it('extends the BGL from 3 → 5 entries when atlas.hiResArray is true', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        atlas: { hiResArray: true },
        capacity: { kind: 'fixed', max: 256 },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });

      expect(calls.createBindGroupLayout.map((d) => d.label)).toEqual([
        'quad-hires-bgl',
        'focusUniforms-bgl',
      ]);
      const entries = calls.createBindGroupLayout[0]!
        .entries as ReadonlyArray<GPUBindGroupLayoutEntry>;
      expect(entries).toHaveLength(5);
      expect(entries[3]!.binding).toBe(3);
      expect(entries[4]!.binding).toBe(4);
      // Hi-res array texture: FRAGMENT-only, float sample type,
      // '2d-array' view dimension. The viewDimension literal is what
      // makes WGSL's `texture_2d_array<f32>` resolve at pipeline-link time.
      expect(entries[3]!.visibility).toBe(GPUShaderStage.FRAGMENT);
      expect(entries[3]!.texture).toBeDefined();
      expect(entries[3]!.texture!.sampleType).toBe('float');
      expect(entries[3]!.texture!.viewDimension).toBe('2d-array');
      // Binding 4 is the linear sampler for the hi-res array.
      expect(entries[4]!.visibility).toBe(GPUShaderStage.FRAGMENT);
      expect(entries[4]!.sampler).toBeDefined();
      expect(entries[4]!.sampler!.type).toBe('filtering');
    });

    it('defers bind-group composition until both bindAtlas + bindHiResArray are called', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        atlas: { hiResArray: true },
        capacity: { kind: 'fixed', max: 16 },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      expect(calls.createBindGroup).toHaveLength(0);

      // bindAtlas alone is insufficient — all 5 resources are required
      // before composing against a 5-entry BGL.
      const fakeAtlasView = {} as GPUTextureView;
      r.bindAtlas!(fakeAtlasView);
      expect(calls.createBindGroup).toHaveLength(0);

      const fakeArrayView = {} as GPUTextureView;
      r.bindHiResArray!(fakeArrayView);
      // Both halves present — bind group composes.
      expect(calls.createBindGroup).toHaveLength(1);
      const desc = calls.createBindGroup[0]!;
      const entries = desc.entries as ReadonlyArray<GPUBindGroupEntry>;
      expect(entries).toHaveLength(5);
      expect(entries[1]!.resource).toBe(fakeAtlasView);
      expect(entries[3]!.resource).toBe(fakeArrayView);
    });
  });

  describe('capacity strategies', () => {
    it('preallocates the instance buffer at construction with kind:fixed', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        atlas: {},
        capacity: { kind: 'fixed', max: 100 },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });

      // Two buffers: uniform (96 bytes) + instance (100 * 48 bytes).
      expect(calls.createBuffer).toHaveLength(2);
      const uniformBuf = calls.createBuffer[0]!;
      expect(uniformBuf.size).toBe(UNIFORM_BYTES);
      const instanceBuf = calls.createBuffer[1]!;
      expect(instanceBuf.size).toBe(100 * BYTES_PER_INSTANCE);
    });

    it('does NOT allocate the instance buffer at construction with kind:grow', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      // Only the uniform buffer up front.
      expect(calls.createBuffer).toHaveLength(1);
      expect(calls.createBuffer[0]!.size).toBe(UNIFORM_BYTES);
    });

    it('regrows the instance buffer when subsequent draws exceed capacity', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });

      const pass = {
        setPipeline: vi.fn(),
        setBindGroup: vi.fn(),
        setVertexBuffer: vi.fn(),
        draw: vi.fn(),
      } as unknown as GPURenderPassEncoder;

      const viewProj = new Float32Array(16);

      // First draw: 10 instances → buffer sized at 64 (the floor).
      r.draw({
        focusBindGroup: FOCUS_BIND_GROUP,
        pass,
        viewProj,
        viewport: [800, 600],
        pxPerRad: 1000,
        instanceBytes: new Float32Array(10 * FLOATS_PER_INSTANCE),
        instanceCount: 10,
      });
      expect(calls.createBuffer).toHaveLength(2);
      expect(calls.createBuffer[1]!.size).toBe(64 * BYTES_PER_INSTANCE);

      // Second draw within capacity: no realloc.
      r.draw({
        focusBindGroup: FOCUS_BIND_GROUP,
        pass,
        viewProj,
        viewport: [800, 600],
        pxPerRad: 1000,
        instanceBytes: new Float32Array(50 * FLOATS_PER_INSTANCE),
        instanceCount: 50,
      });
      expect(calls.createBuffer).toHaveLength(2);

      // Third draw exceeds capacity: old buffer destroyed, new one
      // allocated at the requested size.
      r.draw({
        focusBindGroup: FOCUS_BIND_GROUP,
        pass,
        viewProj,
        viewport: [800, 600],
        pxPerRad: 1000,
        instanceBytes: new Float32Array(200 * FLOATS_PER_INSTANCE),
        instanceCount: 200,
      });
      expect(calls.createBuffer).toHaveLength(3);
      expect(calls.createBuffer[2]!.size).toBe(200 * BYTES_PER_INSTANCE);
      // The previous instance buffer (index 1) was destroyed.
      expect(calls.bufferDestroyed).toContain(1);
    });

    it('skips draw entirely on instanceCount === 0', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      const drawSpy = vi.fn();
      const pass = {
        setPipeline: vi.fn(),
        setBindGroup: vi.fn(),
        setVertexBuffer: vi.fn(),
        draw: drawSpy,
      } as unknown as GPURenderPassEncoder;

      r.draw({
        focusBindGroup: FOCUS_BIND_GROUP,
        pass,
        viewProj: new Float32Array(16),
        viewport: [100, 100],
        pxPerRad: 1000,
        instanceBytes: new Float32Array(0),
        instanceCount: 0,
      });

      expect(drawSpy).not.toHaveBeenCalled();
      // Still no instance buffer allocated.
      expect(calls.createBuffer).toHaveLength(1);
    });

    it('skips draw silently when atlas-capable renderer has no atlas bound yet', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        atlas: {},
        capacity: { kind: 'fixed', max: 16 },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      const drawSpy = vi.fn();
      const pass = {
        setPipeline: vi.fn(),
        setBindGroup: vi.fn(),
        setVertexBuffer: vi.fn(),
        draw: drawSpy,
      } as unknown as GPURenderPassEncoder;

      // No bindAtlas() call — bind group is undefined.
      r.draw({
        focusBindGroup: FOCUS_BIND_GROUP,
        pass,
        viewProj: new Float32Array(16),
        viewport: [100, 100],
        pxPerRad: 1000,
        instanceBytes: new Float32Array(5 * FLOATS_PER_INSTANCE),
        instanceCount: 5,
      });

      expect(drawSpy).not.toHaveBeenCalled();
      // No bind group ever built.
      expect(calls.createBindGroup).toHaveLength(0);
    });
  });

  describe('destroy', () => {
    it('destroys uniform + instance buffers under fixed capacity', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        atlas: {},
        capacity: { kind: 'fixed', max: 16 },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      r.destroy();
      // Uniform (index 0) + instance (index 1).
      expect(calls.bufferDestroyed.sort()).toEqual([0, 1]);
    });

    it('destroys only the uniform buffer under grow when no draw has happened', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      r.destroy();
      // Only the uniform buffer (index 0) ever existed.
      expect(calls.bufferDestroyed).toEqual([0]);
    });
  });

  describe('viewSlotCount (Task 13b)', () => {
    it('allocates one @group(0) buffer per slot when viewSlotCount > 1', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
        viewSlotCount: 3,
      });
      // No atlas: 3 uniform buffers, eagerly bound bind groups, no instance
      // buffer yet (grow strategy).
      expect(calls.createBuffer).toHaveLength(3);
      for (const desc of calls.createBuffer) {
        expect(desc.size).toBe(UNIFORM_BYTES);
      }
      expect(calls.createBindGroup).toHaveLength(3);
    });

    it('two draw() calls with different viewSlot write into DIFFERENT physical buffers — the writeBuffer/submit race this closes', async () => {
      const { ctx, calls } = makeStubContext();
      const r = await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
        viewSlotCount: 3,
      });

      const bindGroupsSeen: unknown[] = [];
      const pass = {
        setPipeline: vi.fn(),
        setBindGroup: (slot: number, bg: unknown) => {
          if (slot === 0) bindGroupsSeen.push(bg);
        },
        setVertexBuffer: vi.fn(),
        draw: vi.fn(),
      } as unknown as GPURenderPassEncoder;

      // A sky-cubemap capture sweep: two `draw()` calls (different faces) in
      // the same frame, both before one `submit()`.
      r.draw({
        focusBindGroup: FOCUS_BIND_GROUP,
        pass,
        viewProj: new Float32Array(16),
        viewport: [512, 512],
        pxPerRad: 1000,
        instanceBytes: new Float32Array(FLOATS_PER_INSTANCE),
        instanceCount: 1,
        viewSlot: 1,
      });
      r.draw({
        focusBindGroup: FOCUS_BIND_GROUP,
        pass,
        viewProj: new Float32Array(16),
        viewport: [512, 512],
        pxPerRad: 1000,
        instanceBytes: new Float32Array(FLOATS_PER_INSTANCE),
        instanceCount: 1,
        viewSlot: 2,
      });

      // The @group(0) bind group resolves to a DIFFERENT physical bind group
      // (over a different uniform buffer) per view slot.
      expect(bindGroupsSeen[0]).not.toBe(bindGroupsSeen[1]);

      // The uniform writeBuffer calls target different underlying buffers —
      // slot 2's write can never land in slot 1's buffer.
      const uniformWriteTargets = calls.writeBuffer
        .filter((w) => (w.data as Float32Array).length === UNIFORM_BYTES / 4)
        .map((w) => (w.buffer as { label?: string }).label);
      expect(uniformWriteTargets).toEqual(['test-uniforms-slot1', 'test-uniforms-slot2']);
    });
  });

  describe('blend mode', () => {
    it('applies additive blend factors when blend = "additive"', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'additive',
        targetFormat: 'rgba16float',
      });
      const desc = calls.createRenderPipelineAsync[0]!;
      const target = desc.fragment!.targets[0]!;
      // Both color + alpha use {one, one, add}.
      expect(target!.blend!.color.srcFactor).toBe('one');
      expect(target!.blend!.color.dstFactor).toBe('one');
    });

    it('applies premultiplied-OVER blend factors when blend = "alpha"', async () => {
      const { ctx, calls } = makeStubContext();
      await createInstancedQuadRenderer(ctx.device, {
        label: 'test',
        vertexSource: '@vertex fn vs() {}',
        fragmentSource: '@fragment fn fs() {}',
        capacity: { kind: 'grow' },
        blend: 'alpha',
        targetFormat: 'rgba16float',
      });
      const desc = calls.createRenderPipelineAsync[0]!;
      const target = desc.fragment!.targets[0]!;
      expect(target!.blend!.color.srcFactor).toBe('src-alpha');
      expect(target!.blend!.color.dstFactor).toBe('one-minus-src-alpha');
    });
  });
});
