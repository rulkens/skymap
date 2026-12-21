/**
 * The volume renderer as data: what the draw computes (the decay-then-fields order, which pipeline a
 * region picks, the palette re-upload, the opacity gate, the jitter wrap) and who owns what at
 * teardown. Struct offsets are the shader's own (`writeUniforms`), so no layout test lives here.
 */
import { describe, it, expect, vi } from 'vitest';
import type { Mat4 } from 'wgpu-matrix';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { descriptorOf, fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { commandsNamed, fakeRenderPass } from '../../../../helpers/gpu/fakePass';
import { createVolumeFieldRenderer } from '../../../../../src/services/gpu/renderers/volumeField/render/volumeFieldRenderer';
import { createVolumeLevelsRenderer } from '../../../../../src/services/gpu/renderers/volumeField/render/volumeLevelsRenderer';
import { drawVolumeFields } from '../../../../../src/services/gpu/renderers/volumeField/render/draw/drawVolumeFields';
import { VOLUME_UNIFORMS } from '../../../../../src/services/gpu/renderers/volumeField/data/volumeUniforms';
import { attachVolumeRegion } from '../../../../../src/services/gpu/renderers/volumeField/utils/attachVolumeRegion';
import { hasActiveVolumeFields } from '../../../../../src/services/gpu/renderers/volumeField/utils/hasActiveVolumeFields';
import { unloadVolumeField } from '../../../../../src/services/gpu/renderers/volumeField/utils/unloadVolumeField';
import { uploadVolumeField } from '../../../../../src/services/gpu/renderers/volumeField/utils/uploadVolumeField';
import { destroyRenderer } from '../../../../../src/services/gpu/destroyRenderer';
import { ready } from '../../../../../src/services/gpu/ready';
import { MCPM_ENTRY } from '../../../../../src/layers/cosmicWebDensity/sources/mcpm';
import type { DetailRegionDraw } from '../../../../../src/@types/rendering/DetailRegionDraw';
import type { GpuVolume } from '../../../../../src/@types/rendering/GpuVolume';
import type { VolumeFieldDrawInputs } from '../../../../../src/@types/rendering/VolumeFieldDrawInputs';
import type { VolumeFieldSettings } from '../../../../../src/@types/settings/VolumeFieldSettings';

const OPTS = { targetFormat: 'bgra8unorm' } as const;
const INPUTS: VolumeFieldDrawInputs = { jitterIndex: 1, steps: 128, weight: 1 };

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

async function build() {
  const device = fakeGpuDevice();
  const renderer = createVolumeFieldRenderer(device, OPTS);
  const levels = createVolumeLevelsRenderer(device, OPTS);
  await compiled(device, ...Object.values(renderer.specs), ...Object.values(levels.specs));
  return { device, renderer, field: ready(device, renderer)!, levels: ready(device, levels)! };
}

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

type Built = Awaited<ReturnType<typeof build>>;
type DrawOptions = {
  settings?: Record<string, unknown>;
  opacity?: number;
  region?: DetailRegionDraw | null;
  inputs?: VolumeFieldDrawInputs;
  withLevels?: boolean;
};
function draw(b: Built, o: DrawOptions = {}) {
  const { pass, commands } = fakeRenderPass(b.device);
  drawVolumeFields(pass, b.field, o.withLevels ? b.levels : undefined, {
    viewProj: new Float32Array(16) as unknown as Mat4,
    viewportPx: [320, 180],
    pxPerRad: 1000,
    cameraPosWorld: [0, 0, 5],
    settingsOf: () => fullSettings(o.settings),
    fadeOpacityOf: () => o.opacity ?? 1,
    regionOf: () => o.region ?? null,
    inputs: o.inputs ?? INPUTS,
  });
  return commands;
}

/** The float written to a uniform field of the last VolumeUniforms block. */
function uniformField(device: GPUDevice, name: string): number | undefined {
  const writes = (device as unknown as ReturnType<typeof fakeGpuDevice>).calls.writeBuffer;
  const block = writes
    .filter((w) => (w.data as Float32Array).length === VOLUME_UNIFORMS.size / 4)
    .at(-1);
  const field = VOLUME_UNIFORMS.fields[name];
  return block && field ? (block.data as Float32Array)[field.offset / 4] : undefined;
}

describe('drawVolumeFields', () => {
  it('reads field values from settingsOf', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    draw(b);
    expect(uniformField(b.device, 'intensity')).toBeCloseTo(0.9);
    expect(uniformField(b.device, 'contrast')).toBeCloseTo(4);
    expect(uniformField(b.device, 'exposure')).toBeCloseTo(3);
    expect(uniformField(b.device, 'trim')).toBeCloseTo(0.1);
  });

  it('seeds contrastCenter and envelope from the upload statics, for any id', async () => {
    const b = await build();
    const statics = {
      paletteId: 'viridis' as const,
      contrastCenter: 0.5,
      envelope: { inner: 0.7, outer: 1.2 },
    };
    uploadVolumeField(b.renderer, 'dust', fixture(), statics);
    draw(b, { settings: { paletteId: 'viridis' } });
    expect(uniformField(b.device, 'contrastCenter')).toBeCloseTo(0.5);
    expect(uniformField(b.device, 'envelopeInner')).toBeCloseTo(0.7);
    expect(uniformField(b.device, 'envelopeOuter')).toBeCloseTo(1.2);
  });

  it('re-uploads the LUT once when the palette setting changes', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    const before = b.device.calls.writeTexture.length;
    draw(b);
    expect(b.device.calls.writeTexture).toHaveLength(before);
    draw(b, { settings: { paletteId: 'viridis' } });
    expect(b.device.calls.writeTexture).toHaveLength(before + 1);
    draw(b, { settings: { paletteId: 'viridis' } });
    expect(b.device.calls.writeTexture).toHaveLength(before + 1);
  });

  it('skips an enabled field whose resolved opacity is 0', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    const commands = draw(b, { opacity: 0 });
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(0);
    expect(uniformField(b.device, 'intensity')).toBeUndefined();
  });

  it('wraps the jitter index so the integer survives the f32 uniform', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    draw(b, { inputs: { ...INPUTS, jitterIndex: 1_000_005 } });
    expect(uniformField(b.device, 'jitterIndex')).toBe(5);
  });

  // A decay per field would fade every field drawn before it. One decay, then every field adds at w.
  it('below weight 1, one decay draw precedes every field, and the blend constant is set', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    uploadVolumeField(b.renderer, 'mcpm-2mrs', fixture(), MCPM_ENTRY);
    const commands = draw(b, { inputs: { ...INPUTS, weight: 0.25 } });
    const log = commands.filter((c) =>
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
    expect(log[1]!.args[0]).toBe(b.field.pipelines.decay);
  });

  it('at weight 1 no decay draw is issued', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    const commands = draw(b);
    expect(commandsNamed(commands, 'draw')).toHaveLength(0);
    expect(commandsNamed(commands, 'drawIndexed')).toHaveLength(1);
  });
});

describe('volume fields, unload and re-upload', () => {
  it("unload destroys the field's volume, palette and two buffers and drops it", async () => {
    const b = await build();
    const volume = fixture();
    uploadVolumeField(b.renderer, 'mcpm', volume, MCPM_ENTRY);
    const field = b.renderer.resources.fields.get('mcpm')!;
    const owned = [field.paletteTexture, field.uniformBuffer, field.fadeBuffer];
    for (const o of owned) vi.spyOn(o, 'destroy');
    unloadVolumeField(b.renderer, 'mcpm');
    expect(volume.texture.destroy).toHaveBeenCalledTimes(1);
    for (const o of owned) expect(o.destroy).toHaveBeenCalledTimes(1);
    expect(b.renderer.resources.fields.size).toBe(0);
  });

  it("re-uploading the same id destroys the previous field's resources first", async () => {
    const b = await build();
    const first = fixture();
    uploadVolumeField(b.renderer, 'mcpm', first, MCPM_ENTRY);
    const palette = b.renderer.resources.fields.get('mcpm')!.paletteTexture;
    vi.spyOn(palette, 'destroy');
    const second = fixture();
    uploadVolumeField(b.renderer, 'mcpm', second, MCPM_ENTRY);
    expect(first.texture.destroy).toHaveBeenCalledTimes(1);
    expect(second.texture.destroy).not.toHaveBeenCalled();
    expect(palette.destroy).toHaveBeenCalledTimes(1);
    expect(b.renderer.resources.fields.size).toBe(1);
  });
});

describe('hasActiveVolumeFields', () => {
  it('is false when the only enabled field has opacity 0, true through a fade-out tail', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    const settings = (enabled: boolean) => () => fullSettings({ enabled });
    expect(hasActiveVolumeFields(b.renderer, settings(true), () => 0)).toBe(false);
    expect(hasActiveVolumeFields(b.renderer, settings(false), () => 0.5)).toBe(true);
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

describe('detail regions', () => {
  const regionTexture = () =>
    ({ createView: vi.fn(() => ({})), destroy: vi.fn() }) as unknown as GPUTexture;
  /** The march pipeline of the last field drawn, as its REGION[-levels] variant name. */
  const variantOf = (b: Built, o: DrawOptions) => {
    const pipeline = commandsNamed(draw(b, o), 'setPipeline').at(-1)!.args[0];
    const { fragment } = descriptorOf<GPURenderPipelineDescriptor>(pipeline as object);
    const { REGION, LEVELS } = fragment!.constants as Record<string, number>;
    return `${REGION}${LEVELS ? '-levels' : ''}`;
  };

  it('a region with no fade picks the steady pipeline; with a fade, the fading one', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    attachVolumeRegion(b.renderer, 'mcpm', regionTexture());
    expect(variantOf(b, { region: null })).toBe('0');
    expect(variantOf(b, { region: STEADY })).toBe('1');
    expect(variantOf(b, { region: FADING })).toBe('2');
  });

  it('a region value with no attached texture draws the base pipeline', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    expect(variantOf(b, { region: FADING })).toBe('0');
  });

  it('showLevels draws the LEVELS twin of the chosen variant', async () => {
    const b = await build();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    attachVolumeRegion(b.renderer, 'mcpm', regionTexture());
    const levels = { settings: { showLevels: true }, withLevels: true };
    expect(variantOf(b, { ...levels, region: FADING })).toBe('2-levels');
    expect(variantOf(b, { ...levels, region: STEADY })).toBe('1-levels');
    expect(variantOf(b, { region: STEADY })).toBe('1');
  });

  // The debug view must cost nothing until it is turned on: the normal renderer holds no twin.
  it('the field renderer declares no LEVELS pipeline', async () => {
    const b = await build();
    for (const spec of Object.values(b.renderer.specs)) {
      expect(spec.fragment?.constants?.LEVELS ?? 0).toBe(0);
    }
    expect(Object.keys(b.levels.specs)).toHaveLength(3);
  });

  it('a base re-upload keeps the region bound; detaching drops it; teardown spares the texture', async () => {
    const b = await build();
    const texture = regionTexture();
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    attachVolumeRegion(b.renderer, 'mcpm', texture);
    uploadVolumeField(b.renderer, 'mcpm', fixture(), MCPM_ENTRY);
    expect(variantOf(b, { region: STEADY })).toBe('1');
    attachVolumeRegion(b.renderer, 'mcpm', null);
    expect(variantOf(b, { region: STEADY })).toBe('0');
    attachVolumeRegion(b.renderer, 'mcpm', texture);
    destroyRenderer(b.renderer);
    expect(texture.destroy).not.toHaveBeenCalled();
  });
});
