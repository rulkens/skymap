import { describe, it, expect, vi } from 'vitest';
import { createCloudShellRenderer } from '../../../../../src/layers/body/clouds/render/cloudShellRenderer';
import { CLOUD_SHELL_UNIFORM_FLOATS } from '../../../../../src/layers/body/clouds/render/packCloudShellUniforms';

/**
 * The shell is a CLOSED sphere: `cullMode: 'back'` culls every triangle once the camera moves
 * inside it, with no fallback (spec §5c). Pinned: a second, front-cull pipeline sharing every other
 * pipeline state, selected by `draw`'s `inside` argument (the discriminant shape of
 * `atmosphereShellRenderer`'s inside/outside pair).
 */

type Harness = {
  device: GPUDevice;
  renderPipelines: GPURenderPipelineDescriptor[];
  descOf: Map<unknown, GPURenderPipelineDescriptor>;
};

function mockDevice(): Harness {
  const renderPipelines: GPURenderPipelineDescriptor[] = [];
  const descOf = new Map<unknown, GPURenderPipelineDescriptor>();
  const device = {
    createSampler: vi.fn(() => ({})),
    createShaderModule: vi.fn(() => ({
      getCompilationInfo: () => Promise.resolve({ messages: [] }),
    })),
    createTexture: vi.fn((desc: GPUTextureDescriptor) => ({
      createView: vi.fn(() => ({})),
      destroy: vi.fn(),
      // generateMipChain reads these off the texture.
      mipLevelCount: desc.mipLevelCount ?? 1,
      format: desc.format,
    })),
    createBuffer: vi.fn(() => ({ destroy: vi.fn() })),
    createBindGroupLayout: vi.fn(() => ({})),
    createBindGroup: vi.fn(() => ({})),
    createPipelineLayout: vi.fn(() => ({})),
    createRenderPipelineAsync: vi.fn(async () => ({})),
    createRenderPipeline: vi.fn((desc: GPURenderPipelineDescriptor) => {
      renderPipelines.push(desc);
      const handle = {};
      descOf.set(handle, desc);
      return handle;
    }),
    createCommandEncoder: vi.fn(() => ({
      beginRenderPass: vi.fn(() => ({
        setPipeline: vi.fn(),
        setBindGroup: vi.fn(),
        draw: vi.fn(),
        end: vi.fn(),
      })),
      finish: vi.fn(() => ({})),
    })),
    queue: {
      writeBuffer: vi.fn(),
      writeTexture: vi.fn(),
      copyExternalImageToTexture: vi.fn(),
      submit: vi.fn(),
    },
  } as unknown as GPUDevice;
  return { device, renderPipelines, descOf };
}

async function build() {
  const h = mockDevice();
  const renderer = await createCloudShellRenderer(h.device, 'rgba16float', 'depth32float', true);
  return { ...h, renderer };
}

describe('createCloudShellRenderer — outside/inside pipeline pair', () => {
  it('builds two shell pipelines identical except cullMode', async () => {
    const { renderPipelines } = await build();
    expect(renderPipelines).toHaveLength(2);
    const [outside, inside] = renderPipelines as [
      GPURenderPipelineDescriptor,
      GPURenderPipelineDescriptor,
    ];
    expect(inside.vertex).toEqual(outside.vertex);
    expect(inside.fragment).toEqual(outside.fragment);
    expect(inside.depthStencil).toEqual(outside.depthStencil);
    expect(inside.layout).toBe(outside.layout);
    expect(outside.primitive!.cullMode).toBe('back');
    expect(inside.primitive!.cullMode).toBe('front');
  });

  // A capture face mirrors winding, so the outside wall then needs the front cull.
  it('draws front-cull inside and back-cull outside, swapped in a mirrored view', async () => {
    const { descOf, renderer } = await build();
    const cullModeOf = (p: unknown): GPUCullMode | undefined => descOf.get(p)?.primitive?.cullMode;
    const pass = {
      setPipeline: vi.fn(),
      setBindGroup: vi.fn(),
      setVertexBuffer: vi.fn(),
      setIndexBuffer: vi.fn(),
      drawIndexed: vi.fn(),
    } as unknown as GPURenderPassEncoder;

    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), false, false);
    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), true, false);
    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), false, true);
    renderer.draw(pass, new Float32Array(CLOUD_SHELL_UNIFORM_FLOATS), true, true);

    const setPipelineSpy = pass.setPipeline as unknown as ReturnType<typeof vi.fn>;
    const culls = setPipelineSpy.mock.calls.map((call) => cullModeOf(call[0]));
    expect(culls).toEqual(['back', 'front', 'front', 'back']);
  });

  // The shell's map is a second full copy of Earth's clouds; release must free it
  // while keeping a transparent stand-in bound.
  it('clearTexture destroys the map and rebinds the transparent placeholder', async () => {
    const { device, renderer } = await build();
    const created = (device.createTexture as unknown as ReturnType<typeof vi.fn>).mock.results;
    renderer.setTexture({ width: 4, height: 2 } as unknown as ImageBitmap);
    const placeholder = created[0]!.value;
    const map = created.at(-1)!.value;

    renderer.clearTexture();

    expect(map.destroy).toHaveBeenCalledOnce();
    expect(placeholder.destroy).not.toHaveBeenCalled();
    const bindGroups = (device.createBindGroup as unknown as ReturnType<typeof vi.fn>).mock.calls;
    const lastEntries = bindGroups.at(-1)![0].entries as GPUBindGroupEntry[];
    expect(lastEntries.find((e) => e.binding === 2)!.resource).toBe(
      placeholder.createView.mock.results.at(-1)!.value,
    );
  });
});
