/**
 * createFieldDirectionCache — see `FieldDirectionCache`. Nothing touches the
 * device until the first `allocate`, so a host that never serves the cache
 * (the app today, every unit test) pays nothing for it.
 */
import type { CubeFace } from '../../../../../@types/rendering/CubeFace';
import type { DustTransmitTarget } from '../../dust/@types/DustTransmitTarget';
import type { FieldCacheTier } from '../@types/FieldCacheTier';
import type { FieldDirectionCache } from '../@types/FieldDirectionCache';
import type { FieldDirectionCacheDeps } from '../@types/FieldDirectionCacheDeps';

import { DUST_TRANSMIT_LAYER_COUNT } from '../../data/dustTransmitRow';
import { FIELD_CACHE_TIERS } from '../data/fieldCacheTiers';
import { beginClearPass } from '../../../../../services/gpu/lib/beginClearPass';
import {
  CACHE_RESAMPLE_UNIFORM_FLOATS,
  packCacheResampleUniforms,
} from '../render/packCacheResampleUniforms';

import resampleVsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/cacheResample/vertex.wesl?static';
import resampleFsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/cacheResample/fragment.wesl?static';

const CUBE_FACES: readonly CubeFace[] = [0, 1, 2, 3, 4, 5];
/** Both cube formats in use are `rgba16float`. */
const BYTES_PER_TEXEL = 8;

export function createFieldDirectionCache(
  device: GPUDevice,
  deps: FieldDirectionCacheDeps,
): FieldDirectionCache {
  const formatOf = (tier: FieldCacheTier): GPUTextureFormat =>
    tier === 'dustMap' ? deps.dustMapFormat : deps.hdrFormat;
  const perTier = <T>(make: (tier: FieldCacheTier) => T): Record<FieldCacheTier, T> => ({
    dustMap: make('dustMap'),
    field: make('field'),
    dig: make('dig'),
  });
  const attachAndSample = (): GPUTextureUsageFlags =>
    GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;

  /** What the resample pass needs whatever the cubes' sizes. */
  function makeResampleKit() {
    const layout = device.createBindGroupLayout({
      label: 'galaxy:fieldCacheResampleBGL',
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        {
          binding: 1,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { sampleType: 'float', viewDimension: 'cube' },
        },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      ],
    });
    const vertex = {
      module: deps.makeShader(resampleVsWgsl, 'galaxy:fieldCacheResample.vertex'),
      entryPoint: 'vs',
    };
    const fragmentModule = deps.makeShader(resampleFsWgsl, 'galaxy:fieldCacheResample.fragment');
    const pipelineLayout = device.createPipelineLayout({
      label: 'galaxy:fieldCacheResamplePL',
      bindGroupLayouts: [layout],
    });
    const byFormat = new Map<GPUTextureFormat, GPURenderPipeline>();
    // No blend: the pass owns its target, as the splat pass it stands in for does.
    const pipelineFor = (format: GPUTextureFormat): GPURenderPipeline => {
      const made =
        byFormat.get(format) ??
        device.createRenderPipeline({
          label: `galaxy:fieldCacheResamplePipe:${format}`,
          layout: pipelineLayout,
          vertex,
          fragment: { module: fragmentModule, entryPoint: 'fs', targets: [{ format }] },
          primitive: { topology: 'triangle-list' },
        });
      byFormat.set(format, made);
      return made;
    };
    return {
      layout,
      sampler: device.createSampler({
        label: 'galaxy:fieldCacheSampler',
        magFilter: 'linear',
        minFilter: 'linear',
      }),
      // One buffer per tier: a view's three passes share one submit, so a
      // shared buffer would hand every pass the last tier's gain.
      ubo: perTier((tier) =>
        device.createBuffer({
          label: `galaxy:fieldCacheResampleUniforms:${tier}`,
          size: CACHE_RESAMPLE_UNIFORM_FLOATS * 4,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        }),
      ),
      pipeline: perTier((tier) => pipelineFor(formatOf(tier))),
    };
  }
  let kit: ReturnType<typeof makeResampleKit> | null = null;

  function makeCube(tier: FieldCacheTier, size: number) {
    const { layout, sampler, ubo } = (kit ??= makeResampleKit());
    const texture = device.createTexture({
      label: `galaxy:fieldCacheCube:${tier}`,
      size: [size, size, CUBE_FACES.length],
      format: formatOf(tier),
      usage: attachAndSample(),
    });
    return {
      texture,
      bytes: CUBE_FACES.length * size * size * BYTES_PER_TEXEL,
      faces: CUBE_FACES.map((face) => ({
        view: texture.createView({ dimension: '2d', baseArrayLayer: face, arrayLayerCount: 1 }),
        sizePx: { width: size, height: size },
      })),
      bindGroup: device.createBindGroup({
        label: `galaxy:fieldCacheResampleBG:${tier}`,
        layout,
        entries: [
          { binding: 0, resource: { buffer: ubo[tier] } },
          { binding: 1, resource: texture.createView({ dimension: 'cube' }) },
          { binding: 2, resource: sampler },
        ],
      }),
    };
  }
  let cubes: Record<FieldCacheTier, ReturnType<typeof makeCube>> | null = null;
  let scratch: {
    readonly texture: GPUTexture;
    readonly bytes: number;
    readonly target: DustTransmitTarget;
  } | null = null;
  const uniformData = new Float32Array(CACHE_RESAMPLE_UNIFORM_FLOATS);

  function releaseScratch(): void {
    scratch?.texture.destroy();
    scratch = null;
  }

  function release(): void {
    releaseScratch();
    if (cubes) for (const tier of FIELD_CACHE_TIERS) cubes[tier].texture.destroy();
    cubes = null;
  }

  /** At the dust cube's face size, like the live transmit target at the live dust map's. */
  function scratchTarget(size: number): DustTransmitTarget {
    if (scratch) return scratch.target;
    const texture = device.createTexture({
      label: 'galaxy:fieldCacheScratchTransmit',
      size: [size, size, DUST_TRANSMIT_LAYER_COUNT],
      format: deps.dustMapFormat,
      usage: attachAndSample(),
    });
    scratch = {
      texture,
      bytes: DUST_TRANSMIT_LAYER_COUNT * size * size * BYTES_PER_TEXEL,
      target: {
        view: texture.createView({ dimension: '2d-array' }),
        layers: Array.from({ length: DUST_TRANSMIT_LAYER_COUNT }, (_unused, layer) =>
          texture.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 }),
        ),
      },
    };
    return scratch.target;
  }

  return {
    allocate(faceSizes): void {
      release();
      cubes = perTier((tier) => makeCube(tier, faceSizes[tier]));
    },

    faceTargets(face) {
      if (!cubes) throw new Error('createFieldDirectionCache: faceTargets before allocate');
      const dustMap = cubes.dustMap.faces[face]!;
      const dig = cubes.dig.faces[face]!;
      return {
        dustMap,
        dustTransmit: scratchTarget(dustMap.sizePx.width),
        field: cubes.field.faces[face]!,
        dig,
        shells: dig,
        young: dig,
      };
    },

    releaseScratch,

    encodeResample(encoder, { tiers, camera, emissionGain, targets, timestampWrites }): void {
      if (!cubes || !kit) throw new Error('createFieldDirectionCache: resample before allocate');
      for (const tier of tiers) {
        // Tau is not light: exposure never scales it.
        packCacheResampleUniforms(camera, tier === 'dustMap' ? 1 : emissionGain, uniformData);
        device.queue.writeBuffer(kit.ubo[tier], 0, uniformData);
        const pass = beginClearPass(
          encoder,
          `galaxy:fieldCacheResample:${tier}`,
          targets[tier].view,
          timestampWrites?.(tier),
        );
        pass.setPipeline(kit.pipeline[tier]);
        pass.setBindGroup(0, cubes[tier].bindGroup);
        pass.draw(3);
        pass.end();
      }
    },

    release,

    get bytes(): number {
      const held = cubes ? FIELD_CACHE_TIERS.reduce((sum, tier) => sum + cubes![tier].bytes, 0) : 0;
      return held + (scratch?.bytes ?? 0);
    },
  };
}
