import { describe, it, expect, vi } from 'vitest';
import { descriptorOf, fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { FOREGROUND_DEPTH_FORMAT } from '../../../../../src/data/renderTargetFormats';
import { createAtmosphereShellRenderer } from '../../../../../src/layers/body/atmosphere/render/atmosphereShellRenderer';
import { ATMOSPHERE_PARAMS } from '../../../../../src/layers/body/atmosphere/data/atmosphereParams';
import { ATMOSPHERE_UNIFORM_FLOATS } from '../../../../../src/layers/body/atmosphere/render/packAtmosphereUniforms';
import type { AtmosphereShellDepth } from '../../../../../src/layers/body/atmosphere/@types/AtmosphereShellDepth';

/**
 * The shell draws its geometry TWICE (MULTIPLY then ADD) because per-channel
 * extinction does not fit one alpha channel. Nothing in the type system pins the
 * two passes together, so these tests pin the failures that are silent and
 * visual: a collapse back to one blend, divergent depth/cull state (the two
 * passes stop covering the same pixels, so the limb double-counts or drops), an
 * entry point the shader does not declare, and the draw order (ADD first would
 * attenuate this body's own in-scatter by its own transmittance).
 */

const DUAL_SOURCE = ['dual-source-blending'];

/** `texturesByLabel` is latest-write-wins: it grabs the texture a label resolved to before vs. after a resize. */
async function build(features: readonly string[] = []) {
  const device = fakeGpuDevice();
  for (const feature of features) (device.features as Set<string>).add(feature);
  const createTexture = vi.spyOn(device, 'createTexture');
  const renderer = await createAtmosphereShellRenderer(device, 'rgba16float', {
    earth: ATMOSPHERE_PARAMS.earth!,
  });
  const renderPipelines = device.calls.createRenderPipelineAsync;
  const shaderCode = device.calls.createShaderModule.map((m) => m.code);
  const bindGroupLabels = () => device.calls.createBindGroup.map((d) => d.label ?? '');
  const textureLabelled = (label: string): GPUTexture =>
    createTexture.mock.results
      .map((r) => r.value)
      .reverse()
      .find((t: GPUTexture) => t.label === label)!;
  return { device, renderer, renderPipelines, shaderCode, bindGroupLabels, textureLabelled };
}

const pipelineDescriptor = (p: object) => descriptorOf<GPURenderPipelineDescriptor>(p);

const SCENE_DEPTH_VIEW = { label: 'foreground-depth' } as unknown as GPUTextureView;

/** The sampled-depth record a shell draw takes. A null frame is the
 *  far-placeholder case, which is what every draw below is. */
function shellDepth(view: GPUTextureView = SCENE_DEPTH_VIEW): AtmosphereShellDepth {
  return { frame: null, view, viewportPx: [1280, 720], kmToLocal: 1 / 6471 };
}

function shellRenderPass(): GPURenderPassEncoder {
  return {
    setPipeline: vi.fn(),
    setBindGroup: vi.fn(),
    setVertexBuffer: vi.fn(),
    setIndexBuffer: vi.fn(),
    drawIndexed: vi.fn(),
  } as unknown as GPURenderPassEncoder;
}

function aerialRenderPass(): GPURenderPassEncoder {
  return {
    setPipeline: vi.fn(),
    setBindGroup: vi.fn(),
    draw: vi.fn(),
  } as unknown as GPURenderPassEncoder;
}

/** Classify a shell pipeline by what its colour blend DOES, not by its label —
 *  `dst *= src` is the multiply pass, `dst += src` the add pass. */
function blendRole(desc: GPURenderPipelineDescriptor): string {
  const target = Array.from(desc.fragment!.targets!)[0]!;
  const color = target.blend!.color;
  if (color.srcFactor === 'zero' && color.dstFactor === 'src') return 'multiply';
  if (color.srcFactor === 'one' && color.dstFactor === 'one') return 'add';
  return `other(${color.srcFactor}/${color.dstFactor})`;
}

describe('createAtmosphereShellRenderer — the MULTIPLY/ADD pair', () => {
  it('builds one multiplicative and one additive shell pipeline', async () => {
    const { renderPipelines } = await build();
    // The three LUT bakes are compute pipelines, so every render
    // pipeline here is a shell pass: the outside pair, the probe-shell pair, the aerial
    // pair, the probe-sky pair.
    expect(renderPipelines.map(blendRole)).toEqual([
      'multiply',
      'add',
      'multiply',
      'add',
      'multiply',
      'add',
      'multiply',
      'add',
    ]);
  });

  it('gives both probe pairs the depth format a probe face attaches', async () => {
    // A probe face's body step attaches the probe depth; a pipeline naming no depth
    // format is rejected there, and the atmosphere that face should hold is silently missing.
    const probe = await (
      await build()
    ).renderPipelines.filter((desc) => desc.label?.includes('probe'));
    expect(probe).toHaveLength(4);
    for (const desc of probe) {
      expect(desc.depthStencil?.format).toBe(FOREGROUND_DEPTH_FORMAT);
      expect(desc.depthStencil?.depthWriteEnabled).toBe(false);
    }
  });

  it('declares no depth state on either shell pass — the step attaches none', async () => {
    // The shell's step SAMPLES `foreground:0`'s depth, so its pass has no depth
    // attachment, and WebGPU rejects a pipeline that names a depth format there.
    // Headless-only: on hardware this surfaces as a dropped draw, not an error
    // anything in this suite would see.
    const [multiply, add] = (await (
      await build()
    ).renderPipelines) as [GPURenderPipelineDescriptor, GPURenderPipelineDescriptor];
    expect(multiply.depthStencil).toBeUndefined();
    expect(add.depthStencil).toBeUndefined();
  });

  it('gives both shell passes identical depth, primitive and vertex state', async () => {
    const { renderPipelines } = await build();
    const [multiply, add] = renderPipelines as [
      GPURenderPipelineDescriptor,
      GPURenderPipelineDescriptor,
    ];
    expect(add.depthStencil).toEqual(multiply.depthStencil);
    expect(add.primitive).toEqual(multiply.primitive);
    expect(add.vertex).toEqual(multiply.vertex);
    expect(
      descriptorOf<GPUPipelineLayoutDescriptor>(add.layout as object).bindGroupLayouts,
    ).toEqual(
      descriptorOf<GPUPipelineLayoutDescriptor>(multiply.layout as object).bindGroupLayouts,
    );
    expect(add.fragment!.entryPoint).not.toBe(multiply.fragment!.entryPoint);
  });

  it('names entry points the linked WESL modules actually declare', async () => {
    // The TS `entryPoint` string and the `fn` name in the .wesl are a cross-file
    // contract with no compiler check; a rename on one side fails only when the
    // browser builds the pipeline.
    for (const features of [[], DUAL_SOURCE]) {
      const { renderPipelines, shaderCode } = await build(features);
      const linked = shaderCode.join('\n');
      for (const desc of renderPipelines) {
        for (const entryPoint of [desc.vertex.entryPoint, desc.fragment!.entryPoint]) {
          expect(linked).toMatch(new RegExp(`fn\\s+${entryPoint!}\\s*\\(`));
        }
      }
    }
  });

  it('draws the geometry twice, MULTIPLY before ADD', async () => {
    const { renderer } = await build();
    const order: string[] = [];
    const pass = {
      setPipeline: vi.fn((p: object) => {
        order.push(blendRole(pipelineDescriptor(p)));
      }),
      setBindGroup: vi.fn(),
      setVertexBuffer: vi.fn(),
      setIndexBuffer: vi.fn(),
      drawIndexed: vi.fn(() => order.push('draw')),
    } as unknown as GPURenderPassEncoder;

    renderer.draw(pass, 'earth', new Float32Array(ATMOSPHERE_UNIFORM_FLOATS), shellDepth());

    expect(order).toEqual(['multiply', 'draw', 'add', 'draw']);
  });

  it('draws the geometry once where the device blends two sources', async () => {
    // One draw must leave what the pair leaves: `dst = emission + dst * transmit`, alpha too.
    // The pair staying in the draw list would apply the atmosphere twice.
    const { renderer } = await build(DUAL_SOURCE);
    const drawn: GPURenderPipelineDescriptor[] = [];
    const pass = {
      setPipeline: vi.fn((p: object) => drawn.push(pipelineDescriptor(p))),
      setBindGroup: vi.fn(),
      setVertexBuffer: vi.fn(),
      setIndexBuffer: vi.fn(),
      drawIndexed: vi.fn(),
    } as unknown as GPURenderPassEncoder;

    renderer.draw(pass, 'earth', new Float32Array(ATMOSPHERE_UNIFORM_FLOATS), shellDepth());

    expect(pass.drawIndexed).toHaveBeenCalledTimes(1);
    expect(drawn).toHaveLength(1);
    const blend = Array.from(drawn[0]!.fragment!.targets!)[0]!.blend!;
    expect(blend.color).toMatchObject({ srcFactor: 'one', dstFactor: 'src1' });
    expect(blend.alpha).toMatchObject({ srcFactor: 'one', dstFactor: 'src1-alpha' });
    expect(drawn[0]!.depthStencil).toBeUndefined();
  });

  it('rebuilds the bind group only when the sampled depth view changes', async () => {
    // `depthViewOf` hands back a NEW view once the target reallocates; a cached group would keep
    // pointing at the destroyed texture (on iOS, a silently dropped frame). Rebuilding every draw would
    // be a needless per-frame allocation.
    const { renderer, bindGroupLabels } = await build();
    const uniforms = new Float32Array(ATMOSPHERE_UNIFORM_FLOATS);
    renderer.draw(shellRenderPass(), 'earth', uniforms, shellDepth());
    const afterFirst = bindGroupLabels().length;

    renderer.draw(shellRenderPass(), 'earth', uniforms, shellDepth());
    expect(bindGroupLabels().length).toBe(afterFirst);

    const resized = { label: 'foreground-depth-resized' } as unknown as GPUTextureView;
    renderer.draw(shellRenderPass(), 'earth', uniforms, shellDepth(resized));
    expect(bindGroupLabels().slice(afterFirst)).toEqual(['atmosphere-shell-bg-earth']);
  });
});

describe('reconcile — tier-switchable sky-view LUT size', () => {
  it('is a no-op when the size matches what is already built (the every-frame common case)', async () => {
    const { renderer, textureLabelled, bindGroupLabels } = await build();
    const before = textureLabelled('atmosphere-skyview-lut-earth');
    const bindGroupsBefore = bindGroupLabels().length;

    renderer.reconcile({ skyViewLutSize: [192, 108] });

    expect(textureLabelled('atmosphere-skyview-lut-earth')).toBe(before);
    expect(bindGroupLabels().length).toBe(bindGroupsBefore);
  });

  it('recreates skyViewTex and rebuilds every bind group that references it, the aerial renderer included', async () => {
    const { renderer, textureLabelled, bindGroupLabels } = await build();
    const before = textureLabelled('atmosphere-skyview-lut-earth');
    const beforeDestroy = vi.spyOn(before, 'destroy');
    const depthView = { label: 'depth' } as unknown as GPUTextureView;
    // Both the aerial apply and the shell cache their group over a depth view,
    // so each rebuilds after `reconcile` only if it was invalidated there.
    renderer.drawAerialPerspective(aerialRenderPass(), 'earth', depthView);
    renderer.draw(
      shellRenderPass(),
      'earth',
      new Float32Array(ATMOSPHERE_UNIFORM_FLOATS),
      shellDepth(),
    );
    const bindGroupsBefore = bindGroupLabels().length;

    renderer.reconcile({ skyViewLutSize: [64, 36] });

    expect(beforeDestroy).toHaveBeenCalledTimes(1);
    const after = textureLabelled('atmosphere-skyview-lut-earth');
    expect(after).not.toBe(before);
    // skyViewBindGroup (binding 5, storage) and shellBindGroup (binding 2, sampled) reference the
    // resized texture, as does the aerial apply; the two cached groups rebuild lazily at the next draw
    // with the SAME depth view, so the rebuild can only be reconcile's.
    renderer.draw(
      shellRenderPass(),
      'earth',
      new Float32Array(ATMOSPHERE_UNIFORM_FLOATS),
      shellDepth(),
    );
    renderer.drawAerialPerspective(aerialRenderPass(), 'earth', depthView);
    expect(bindGroupLabels().slice(bindGroupsBefore)).toEqual([
      'atmosphere-skyview-bg-earth',
      'atmosphere-shell-bg-earth',
      'atmosphere-aerial-bg-earth',
    ]);
  });
});

/** The LUT is a pure function of its texture and its 16-byte record (the scattering
 *  params and the two startup LUTs never change), so a matching record re-bakes the
 *  table the texture already holds. */
describe('dispatchSkyView — re-bake only a stale LUT', () => {
  function computePass() {
    return { setPipeline: vi.fn(), setBindGroup: vi.fn(), dispatchWorkgroups: vi.fn() };
  }
  const STILL = new Float32Array([6400, 0.25, 0.1, 1]);
  const withSunZenith = (cos: number) => new Float32Array([STILL[0]!, cos, STILL[2]!, STILL[3]!]);

  it('skips while the record is identical, and re-bakes once view height moves by one ulp', async () => {
    const { renderer } = await build();
    const pass = computePass();
    const gpuPass = pass as unknown as GPUComputePassEncoder;

    renderer.dispatchSkyView(gpuPass, 'earth', STILL);
    renderer.dispatchSkyView(gpuPass, 'earth', new Float32Array(STILL));
    expect(pass.dispatchWorkgroups).toHaveBeenCalledTimes(1);

    const moved = new Float32Array(STILL);
    new Uint32Array(moved.buffer)[0]! += 1;
    renderer.dispatchSkyView(gpuPass, 'earth', moved);
    expect(pass.dispatchWorkgroups).toHaveBeenCalledTimes(2);
  });

  it('tolerates sun-zenith drift below 1e-3, measured from the last bake, not the last frame', async () => {
    const { renderer } = await build();
    const pass = computePass();
    const gpuPass = pass as unknown as GPUComputePassEncoder;

    renderer.dispatchSkyView(gpuPass, 'earth', withSunZenith(0.25));
    renderer.dispatchSkyView(gpuPass, 'earth', withSunZenith(0.25 + 0.6e-3));
    expect(pass.dispatchWorkgroups).toHaveBeenCalledTimes(1);

    // Each step is sub-epsilon, but the drift since the bake is not.
    renderer.dispatchSkyView(gpuPass, 'earth', withSunZenith(0.25 + 1.2e-3));
    expect(pass.dispatchWorkgroups).toHaveBeenCalledTimes(2);
  });

  it('re-bakes a recreated LUT even when the record is unchanged', async () => {
    const { renderer } = await build();
    const pass = computePass();
    const gpuPass = pass as unknown as GPUComputePassEncoder;
    renderer.dispatchSkyView(gpuPass, 'earth', STILL);
    renderer.reconcile({ skyViewLutSize: [64, 36] });
    renderer.dispatchSkyView(gpuPass, 'earth', STILL);
    expect(pass.dispatchWorkgroups).toHaveBeenCalledTimes(2);
  });

  it('keeps one record per body, so a body baking the same record still gets its own table', async () => {
    const renderer = await createAtmosphereShellRenderer(fakeGpuDevice(), 'rgba16float', {
      earth: ATMOSPHERE_PARAMS.earth!,
      mars: ATMOSPHERE_PARAMS.mars!,
    });
    const pass = computePass();
    const gpuPass = pass as unknown as GPUComputePassEncoder;
    renderer.dispatchSkyView(gpuPass, 'earth', STILL);
    renderer.dispatchSkyView(gpuPass, 'mars', STILL);
    renderer.dispatchSkyView(gpuPass, 'earth', STILL);
    expect(pass.dispatchWorkgroups).toHaveBeenCalledTimes(2);
  });
});
