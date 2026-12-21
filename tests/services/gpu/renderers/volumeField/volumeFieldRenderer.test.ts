import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { describe, it, expect, vi } from 'vitest';
import type { Mat4 } from 'wgpu-matrix';
import { descriptorOf, fakeGpuDevice, type FakePass } from '../../../../helpers/gpu/fakeGpuDevice';
import { createVolumeFieldRenderer } from '../../../../../src/services/gpu/renderers/volumeField/volumeFieldRenderer';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { MCPM_ENTRY } from '../../../../../src/layers/cosmicWebDensity/sources/mcpm';
import type { GpuVolume } from '../../../../../src/@types/rendering/GpuVolume';
import type { VolumeFieldSettings } from '../../../../../src/@types/settings/VolumeFieldSettings';
import type { VolumeFieldDrawInputs } from '../../../../../src/@types/rendering/VolumeFieldDrawInputs';
import type { VolumeFieldRendererDeps } from '../../../../../src/@types/rendering/VolumeFieldRendererDeps';
import type { DetailRegionDraw } from '../../../../../src/@types/rendering/DetailRegionDraw';

function fixture(): GpuVolume {
  return {
    texture: { createView: vi.fn(() => ({})), destroy: vi.fn() } as unknown as GPUTexture,
    placement: {
      dims: [4, 4, 4],
      frameKind: 'equatorial-cartesian',
      origin: [-100, -100, -100],
      voxelSize: 50,
      rotation: [0, 0, 0, 1],
    },
    gain: 1,
    nativeBox: { offset: [0, 0, 0], scale: [1, 1, 1] },
  };
}

/** The fake device, with `destroy` spied on every texture and buffer it creates, in creation order. */
function trackedDevice() {
  const device = fakeGpuDevice();
  const textures: GPUTexture[] = [];
  const buffers: GPUBuffer[] = [];
  const createTexture = device.createTexture.bind(device);
  const createBuffer = device.createBuffer.bind(device);
  device.createTexture = (desc) => {
    const texture = createTexture(desc);
    vi.spyOn(texture, 'destroy');
    textures.push(texture);
    return texture;
  };
  device.createBuffer = (desc) => {
    const buffer = createBuffer(desc);
    vi.spyOn(buffer, 'destroy');
    buffers.push(buffer);
    return buffer;
  };
  return { device, textures, buffers };
}

async function build() {
  const { device, textures, buffers } = trackedDevice();
  const renderer = createVolumeFieldRenderer(deps(device));
  await compiled(device, ...renderer.pipelineSpecs(false));
  return { device, renderer, textures, buffers };
}

function deps(device: GPUDevice): VolumeFieldRendererDeps {
  return {
    device,
    targetFormat: 'bgra8unorm',
    jitterMask: { createView: () => ({}) } as unknown as GPUTexture,
  };
}

/** A recording pass; the commands land on `record` as the renderer calls them. */
function makePass(device: GPUDevice) {
  const pass = device.createCommandEncoder().beginRenderPass({} as GPURenderPassDescriptor);
  const record = (device as unknown as { calls: { passes: FakePass[] } }).calls.passes.at(-1)!;
  return { pass, record };
}
const countOf = (record: FakePass, method: string) =>
  record.commands.filter((c) => c.method === method).length;

const INPUTS: VolumeFieldDrawInputs = { jitterIndex: 1, steps: 128, weight: 1 };

function fullSettings(overrides: Record<string, unknown> = {}): VolumeFieldSettings {
  return {
    enabled: true,
    intensity: 0.9,
    contrast: 4,
    densityScale: 2,
    paletteId: MCPM_ENTRY.paletteId,
    trim: 0.1,
    exposure: 3,
    ...overrides,
  } as VolumeFieldSettings;
}

/** The per-field uniform scratch (76 floats); the fade write is a 16-byte ArrayBuffer instead. */
function uniformScratch(device: GPUDevice): Float32Array | undefined {
  const writes = (device as unknown as ReturnType<typeof fakeGpuDevice>).calls.writeBuffer;
  const hit = writes.find((w) => w.data instanceof Float32Array && w.data.length === 76);
  return hit?.data as Float32Array | undefined;
}

describe('createVolumeFieldRenderer draw', () => {
  it('draw reads field values from settingsOf', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    const { pass } = makePass(device);
    r.draw(
      pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings(),
      () => 1,
      () => null,
      INPUTS,
    );
    const s = uniformScratch(device);
    expect(s?.[55]).toBeCloseTo(0.9); // intensity
    expect(s?.[57]).toBeCloseTo(4); // contrast
    expect(s?.[56]).toBeCloseTo(2); // densityScale
    expect(s?.[61]).toBeCloseTo(3); // exposure
    expect(s?.[62]).toBeCloseTo(0.1); // trim
  });

  it('upload seeds contrastCenter / envelope from statics, for an id no registry row names', async () => {
    // The renderer names no registry, so a second caller on its own ids needs no wider id union.
    const { device, renderer: r } = await build();
    const statics = {
      paletteId: 'viridis' as const,
      contrastCenter: 0.5,
      envelope: { inner: 0.7, outer: 1.2 },
    };
    expect(() => r.upload('dust', fixture(), statics)).not.toThrow();
    r.draw(
      makePass(device).pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings({ paletteId: statics.paletteId }),
      () => 1,
      () => null,
      INPUTS,
    );
    const s = uniformScratch(device);
    expect(s?.[58]).toBeCloseTo(statics.contrastCenter); // contrastCenter
    expect(s?.[59]).toBeCloseTo(statics.envelope.inner); // envelopeInner
    expect(s?.[60]).toBeCloseTo(statics.envelope.outer); // envelopeOuter
  });

  it('draw re-uploads the LUT once when settingsOf paletteId changes', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    const before = device.calls.writeTexture.length;
    // Draw with the statics-seeded default palette (already resident).
    r.draw(
      makePass(device).pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings({ paletteId: MCPM_ENTRY.paletteId }),
      () => 1,
      () => null,
      INPUTS,
    );
    expect(device.calls.writeTexture).toHaveLength(before);
    // Draw with a different palette — mcpm defaults to 'inferno', so 'viridis' diverges.
    r.draw(
      makePass(device).pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings({ paletteId: 'viridis' }),
      () => 1,
      () => null,
      INPUTS,
    );
    expect(device.calls.writeTexture).toHaveLength(before + 1);
    // Draw again with 'viridis' — already resident, no further upload.
    r.draw(
      makePass(device).pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings({ paletteId: 'viridis' }),
      () => 1,
      () => null,
      INPUTS,
    );
    expect(device.calls.writeTexture).toHaveLength(before + 1);
  });

  it('draw skips an ENABLED field whose resolved opacity is 0', async () => {
    // Opacity is the sole visibility truth: an enabled field spatially faded
    // to 0 (the deep-zoom band) must not burn a raymarch.
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    const { pass, record } = makePass(device);
    r.draw(
      pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings({ enabled: true }),
      () => 0,
      () => null,
      INPUTS,
    );
    expect(countOf(record, 'drawIndexed')).toBe(0);
    expect(uniformScratch(device)).toBeUndefined();
  });

  it('draw packs jitterIndex modulo the wrap', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    r.draw(
      makePass(device).pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings(),
      () => 1,
      () => null,
      { ...INPUTS, jitterIndex: 1_000_005 },
    );
    expect(uniformScratch(device)?.[63]).toBe(5);
  });

  // A decay per field would fade every field drawn before it (MCPM −65% with 2MRS on). One decay,
  // then every field adds at w: dst·(1−w) + w·Σ fields. The blend constant must be set too:
  // WebGPU's default of 0 erases the volume.
  it('below weight 1, one decay draw precedes every field', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    r.upload('mcpm-2mrs', fixture(), MCPM_ENTRY);
    const { pass, record } = makePass(device);
    r.draw(
      pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings(),
      () => 1,
      () => null,
      { ...INPUTS, weight: 0.25 },
    );

    const log = record.commands.filter((c) =>
      ['setBlendConstant', 'setPipeline', 'draw', 'drawIndexed'].includes(c.method),
    );
    expect(log.map((c) => c.method)).toEqual([
      'setBlendConstant',
      'setPipeline',
      'draw',
      'setPipeline',
      'drawIndexed',
      'setPipeline',
      'drawIndexed',
    ]);
    expect(log[0]!.args).toEqual([{ r: 0.25, g: 0.25, b: 0.25, a: 0.25 }]);
    const decay = descriptorOf<GPURenderPipelineDescriptor>(log[1]!.args[0] as object);
    const decayComponent = { srcFactor: 'zero', dstFactor: 'one-minus-constant', operation: 'add' };
    const blend = [...(decay.fragment?.targets ?? [])][0]?.blend;
    expect(blend?.color).toEqual(decayComponent);
    expect(blend?.alpha).toEqual(decayComponent);
    expect(log[2]!.args).toEqual([3]);
  });

  // At weight 1 the executor has just cleared the target, so a decay would scale zero.
  it('at weight 1 no decay draw is issued', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    const { pass, record } = makePass(device);
    r.draw(
      pass,
      new Float32Array(16) as unknown as Mat4,
      [320, 180],
      1000,
      [0, 0, 5],
      () => fullSettings(),
      () => 1,
      () => null,
      INPUTS,
    );
    expect(countOf(record, 'draw')).toBe(0);
    expect(countOf(record, 'drawIndexed')).toBe(1);
  });
});

// How many fields one draw raymarches, every field at full settings and opacity.
function fieldsDrawn(
  device: GPUDevice,
  r: Awaited<ReturnType<typeof createVolumeFieldRenderer>>,
): number {
  const { pass, record } = makePass(device);
  r.draw(
    pass,
    new Float32Array(16) as unknown as Mat4,
    [320, 180],
    1000,
    [0, 0, 5],
    () => fullSettings(),
    () => 1,
    () => null,
    INPUTS,
  );
  return countOf(record, 'drawIndexed');
}

describe('createVolumeFieldRenderer unload / re-upload', () => {
  it("unload destroys the field's four GPU resources and drops it from the map", async () => {
    const { device, renderer: r, textures, buffers } = await build();
    const volume = fixture();
    const before = textures.length;
    r.upload('mcpm', volume, MCPM_ENTRY);
    // upload() creates one texture (the palette; the volume arrives finished) and, last among
    // buffers, [uniformBuffer, fadeBuffer]: the factory already made its own.
    const created = textures.slice(before);
    expect(created).toHaveLength(1);
    const [paletteTexture] = created;
    const [uniformBuffer, fadeBuffer] = buffers.slice(-2);
    r.unload('mcpm');
    expect(volume.texture.destroy).toHaveBeenCalledTimes(1);
    expect(paletteTexture!.destroy).toHaveBeenCalledTimes(1);
    expect(uniformBuffer!.destroy).toHaveBeenCalledTimes(1);
    expect(fadeBuffer!.destroy).toHaveBeenCalledTimes(1);
    expect(fieldsDrawn(device, r)).toBe(0);
  });

  it("re-uploading the same id destroys the previous field's resources first", async () => {
    const { device, renderer: r, textures, buffers } = await build();
    const first = fixture();
    r.upload('mcpm', first, MCPM_ENTRY);
    const paletteTexture = textures.at(-1);
    const [uniformBuffer, fadeBuffer] = buffers.slice(-2);
    const second = fixture();
    r.upload('mcpm', second, MCPM_ENTRY);
    expect(first.texture.destroy).toHaveBeenCalledTimes(1);
    expect(second.texture.destroy).not.toHaveBeenCalled();
    expect(paletteTexture!.destroy).toHaveBeenCalledTimes(1);
    expect(uniformBuffer!.destroy).toHaveBeenCalledTimes(1);
    expect(fadeBuffer!.destroy).toHaveBeenCalledTimes(1);
    // The replace, not an add: exactly one 'mcpm' entry survives.
    expect(fieldsDrawn(device, r)).toBe(1);
  });
});

describe('createVolumeFieldRenderer hasActiveFields', () => {
  it('is false when the only enabled field has opacity 0, true through a fade-out tail', async () => {
    // The liveness projection must see an enabled-but-fully-faded field as
    // INACTIVE (deep zoom: deriveVolumeLiveness goes null, both volume
    // layers disable), while a disabled field mid-fade-out stays ACTIVE so
    // its tail draws to completion — both from the single opacity test.
    const { renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    expect(
      r.hasActiveFields(
        () => fullSettings({ enabled: true }),
        () => 0,
      ),
    ).toBe(false);
    expect(
      r.hasActiveFields(
        () => fullSettings({ enabled: false }),
        () => 0.5,
      ),
    ).toBe(true);
  });
});

const STEADY: DetailRegionDraw = {
  settledLo: [0.2, 0.2, 0.2],
  settledHi: [0.6, 0.6, 0.6],
  texScale: [1, 1, 1],
  voxelMpc: 1,
  fade: null,
};
const FADING: DetailRegionDraw = {
  ...STEADY,
  fade: { intoLo: [0, 0, 0], intoHi: [0, 0, 0], outLo: [0, 0, 0], outHi: [0, 0, 0], w: 0.5 },
};

// Which march variant a pipeline was built as: its `REGION` constant, `-levels` for the debug twin.
function variantOf(pipeline: unknown): string {
  const { fragment } = descriptorOf<GPURenderPipelineDescriptor>(pipeline as object);
  const { REGION, LEVELS } = fragment!.constants as Record<string, number>;
  return `${REGION}${LEVELS ? '-levels' : ''}`;
}
function groupLabelOf(group: unknown): string | undefined {
  return descriptorOf<GPUBindGroupDescriptor>(group as object).label;
}
function drawWith(
  device: GPUDevice,
  r: Awaited<ReturnType<typeof createVolumeFieldRenderer>>,
  region: DetailRegionDraw | null,
  showLevels = false,
): { pipeline: string; group2: unknown } {
  const { pass, record } = makePass(device);
  r.draw(
    pass,
    new Float32Array(16) as unknown as Mat4,
    [320, 180],
    1000,
    [0, 0, 5],
    () => fullSettings({ showLevels }),
    () => 1,
    () => region,
    INPUTS,
  );
  const group2 = record.commands.find((c) => c.method === 'setBindGroup' && c.args[0] === 2)
    ?.args[1];
  const pipeline = record.commands.filter((c) => c.method === 'setPipeline').at(-1)?.args[0];
  return { pipeline: pipeline ? variantOf(pipeline) : 'none', group2 };
}

describe('createVolumeFieldRenderer detail regions', () => {
  const regionTexture = () =>
    ({ createView: vi.fn(() => ({})), destroy: vi.fn() }) as unknown as GPUTexture;

  it('a field with no region draws the base pipeline with the placeholder group 2', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    r.attachRegion('mcpm', regionTexture());
    const drawn = drawWith(device, r, null);
    expect(drawn.pipeline).toBe('0');
    expect(groupLabelOf(drawn.group2)).toBe('density-region-placeholder');
  });

  it('a region without a fade picks the steady pipeline; with a fade, the fading one', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    r.attachRegion('mcpm', regionTexture());
    const regionGroup = device.calls.createBindGroup.at(-1);
    const steady = drawWith(device, r, STEADY);
    const fading = drawWith(device, r, FADING);
    expect(steady.pipeline).toBe('1');
    expect(fading.pipeline).toBe('2');
    expect(descriptorOf(steady.group2 as object)).toBe(regionGroup);
    expect(descriptorOf(fading.group2 as object)).toBe(regionGroup);
    expect(groupLabelOf(steady.group2)).not.toBe('density-region-placeholder');
  });

  // The debug view must cost nothing until it is turned on: the pass declares its pipelines
  // only while a field shows levels, and a draw through them needs them compiled.
  it('showLevels draws the LEVELS twin of the chosen variant, declared on demand', async () => {
    const { device, renderer: r } = await build();
    const levelsBuilt = () =>
      device.calls.createRenderPipelineAsync.filter(
        (desc) => desc.fragment?.constants?.LEVELS === 1,
      ).length;
    expect(levelsBuilt()).toBe(0);
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    r.attachRegion('mcpm', regionTexture());
    drawWith(device, r, FADING);
    expect(levelsBuilt()).toBe(0);
    expect(r.pipelineSpecs(false)).toHaveLength(r.pipelineSpecs(true).length - 3);
    expect(r.levelsReady()).toBe(false);
    expect(levelsBuilt()).toBe(3);
    await compiled(device, ...(r.pipelineSpecs(true) as RenderPipelineSpec[]));
    expect(r.levelsReady()).toBe(true);
    expect(drawWith(device, r, FADING, true).pipeline).toBe('2-levels');
    expect(drawWith(device, r, STEADY, true).pipeline).toBe('1-levels');
    expect(drawWith(device, r, STEADY).pipeline).toBe('1');
    expect(levelsBuilt()).toBe(3);
  });

  it('a region value with no attached texture draws the base pipeline', async () => {
    const { device, renderer: r } = await build();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    const drawn = drawWith(device, r, FADING);
    expect(drawn.pipeline).toBe('0');
    expect(groupLabelOf(drawn.group2)).toBe('density-region-placeholder');
  });

  it('attachRegion(id, null) drops the binding; a base re-upload keeps it; destroy never destroys a region texture', async () => {
    const { device, renderer: r } = await build();
    const texture = regionTexture();
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    r.attachRegion('mcpm', texture);
    r.upload('mcpm', fixture(), MCPM_ENTRY);
    expect(drawWith(device, r, STEADY).pipeline).toBe('1');
    r.attachRegion('mcpm', null);
    expect(drawWith(device, r, STEADY).pipeline).toBe('0');
    r.attachRegion('mcpm', texture);
    r.unload('mcpm');
    r.destroy();
    expect(texture.destroy).not.toHaveBeenCalled();
  });
});
