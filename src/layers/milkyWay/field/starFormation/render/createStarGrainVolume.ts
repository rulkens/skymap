/**
 * createStarGrainVolume — the young stars' point-grain volume (io.wesl
 * bindings 10/11) and its bake. Unlike the one-shot noise volumes
 * (`bakeVolumeTexture`) it takes a parameter, the grain contrast, and carries
 * a mip chain; `bake` refills the SAME texture, so bind groups built from it
 * stay valid. One submit: the point field with the contrast applied, a
 * box-filtered chain down to its mean, then every level divided by that mean,
 * so `starGrain.wesl` reads a mean-1 value with no arithmetic of its own.
 */
import type { StarGrainVolume } from '../@types/StarGrainVolume';

import starGrainBakeWgsl from '../../../../../services/gpu/shaders/milkyWay/field/starGrainBake.wesl?static';
import starGrainMipsWgsl from '../../../../../services/gpu/shaders/milkyWay/field/starGrainMips.wesl?static';

/** Cube edge in texels: 4 per cell of `starGrainBake.wesl`'s 32-cell lattice. */
const SIZE = 128;
/** Down to one texel, the volume's mean. */
const MIP_LEVELS = Math.log2(SIZE) + 1;
/** Both shaders' `@workgroup_size(4, 4, 4)`. */
const WORKGROUP_SIZE = 4;
/** The packed rows' pitch: a buffer-to-texture copy wants every row on a 256-byte boundary, whatever the level's width. */
const ROW_BYTES = 256;

const levelBytes = (mip: number): number => (SIZE >> mip) ** 2 * ROW_BYTES;
/** Where each level's rows start in the packed buffer; the last entry is its size. */
const LEVEL_OFFSETS = [0];
for (let mip = 0; mip < MIP_LEVELS; mip++) {
  LEVEL_OFFSETS.push(LEVEL_OFFSETS[mip]! + levelBytes(mip));
}

export function createStarGrainVolume(
  device: GPUDevice,
  makeShader: (code: string, label: string) => GPUShaderModule,
): StarGrainVolume {
  // r16float: a single grain is ~10x the volume's mean at contrast 1 and more
  // above it, and the fetch is this term's cost, so the texel is as narrow as
  // that range allows. No compute pass can write the format: `bake` copies in.
  const texture = device.createTexture({
    label: 'galaxy:starGrainTex',
    size: [SIZE, SIZE, SIZE],
    dimension: '3d',
    format: 'r16float',
    mipLevelCount: MIP_LEVELS,
    usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
  });
  const sampler = device.createSampler({
    label: 'galaxy:starGrainSampler',
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    addressModeW: 'repeat',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const params = device.createBuffer({
    label: 'galaxy:starGrainBakeParams',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const pipeline = (module: GPUShaderModule, entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({
      label: `galaxy:starGrain:${entryPoint}`,
      layout: 'auto',
      compute: { module, entryPoint },
    });
  const mipsModule = makeShader(starGrainMipsWgsl, 'galaxy:starGrainMips');
  const pointsPipe = pipeline(makeShader(starGrainBakeWgsl, 'galaxy:starGrainBake'), 'cs');
  const downsamplePipe = pipeline(mipsModule, 'downsample');
  const packPipe = pipeline(mipsModule, 'pack');

  function bake(contrast: number): void {
    device.queue.writeBuffer(params, 0, new Float32Array([contrast, 0, 0, 0]));
    // Unnormalised levels and their half-float rows; only this bake reads them.
    const scratch = device.createTexture({
      label: 'galaxy:starGrainScratch',
      size: [SIZE, SIZE, SIZE],
      dimension: '3d',
      format: 'r32float',
      mipLevelCount: MIP_LEVELS,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    const packed = device.createBuffer({
      label: 'galaxy:starGrainPacked',
      size: LEVEL_OFFSETS[MIP_LEVELS]!,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    const level = (mip: number): GPUTextureView =>
      scratch.createView({ baseMipLevel: mip, mipLevelCount: 1 });

    const encoder = device.createCommandEncoder({ label: 'galaxy:starGrainBake' });
    const pass = encoder.beginComputePass({ label: 'galaxy:starGrainBakePass' });
    const dispatch = (
      pipe: GPUComputePipeline,
      mip: number,
      resources: Record<number, GPUBindingResource>,
    ): void => {
      pass.setPipeline(pipe);
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: pipe.getBindGroupLayout(0),
          entries: Object.entries(resources).map(([binding, resource]) => ({
            binding: Number(binding),
            resource,
          })),
        }),
      );
      const groups = Math.ceil((SIZE >> mip) / WORKGROUP_SIZE);
      pass.dispatchWorkgroups(groups, groups, groups);
    };
    dispatch(pointsPipe, 0, { 0: level(0), 1: { buffer: params } });
    for (let mip = 1; mip < MIP_LEVELS; mip++) {
      dispatch(downsamplePipe, mip, { 0: level(mip - 1), 1: level(mip) });
    }
    for (let mip = 0; mip < MIP_LEVELS; mip++) {
      dispatch(packPipe, mip, {
        0: level(mip),
        2: level(MIP_LEVELS - 1),
        3: { buffer: packed, offset: LEVEL_OFFSETS[mip]!, size: levelBytes(mip) },
      });
    }
    pass.end();
    for (let mip = 0; mip < MIP_LEVELS; mip++) {
      const edge = SIZE >> mip;
      encoder.copyBufferToTexture(
        { buffer: packed, offset: LEVEL_OFFSETS[mip]!, bytesPerRow: ROW_BYTES, rowsPerImage: edge },
        { texture, mipLevel: mip },
        [edge, edge, edge],
      );
    }
    device.queue.submit([encoder.finish()]);
    scratch.destroy();
    packed.destroy();
  }

  return {
    texture,
    sampler,
    bake,
    destroy(): void {
      texture.destroy();
      params.destroy();
    },
  };
}
