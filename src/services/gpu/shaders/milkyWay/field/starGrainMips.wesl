// milkyWay/field/starGrainMips.wesl — the two compute steps that turn
// starGrainBake.wesl's point field into the mean-1 mip chain
// hiiSplat/starGrain.wesl samples. 'downsample' box-filters one scratch level
// into the next, down to a single texel: the volume's mean. 'pack' divides a
// scratch level by that mean and writes it as half floats for
// createStarGrainVolume.ts to copy into the sampled volume. Every level is
// divided (not level 0 alone, then re-filtered) so each one's mean is 1 to f16
// rounding: an octave resolved to the top level reads the 1 a skipped fetch
// stands for.

@group(0) @binding(0) var src: texture_3d<f32>;
@group(0) @binding(1) var dst: texture_storage_3d<r32float, write>;
@group(0) @binding(2) var meanTexel: texture_3d<f32>;
@group(0) @binding(3) var<storage, read_write> packedRows: array<u32>;

@compute @workgroup_size(4, 4, 4)
fn downsample(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (any(gid >= textureDimensions(dst))) {
    return;
  }
  let blockOrigin = vec3<i32>(gid) * 2;
  var blockSum = 0.0;
  for (var corner = 0; corner < 8; corner++) {
    let cornerOffset = vec3<i32>(corner & 1, (corner >> 1u) & 1, corner >> 2u);
    blockSum += textureLoad(src, blockOrigin + cornerOffset, 0).x;
  }
  textureStore(dst, vec3<i32>(gid), vec4<f32>(blockSum / 8.0));
}

// One invocation packs two texels along x into one word. The one-texel top
// level has no second texel: its half of the word is never copied.
@compute @workgroup_size(4, 4, 4)
fn pack(@builtin(global_invocation_id) gid: vec3<u32>) {
  let dims = textureDimensions(src);
  let texel = vec3<u32>(gid.x * 2u, gid.yz);
  if (any(texel >= dims)) {
    return;
  }
  // The row pitch is createStarGrainVolume.ts's ROW_BYTES, wider than the
  // level's own row; the range bound here is exactly this level's rows.
  let rowWords = arrayLength(&packedRows) / (dims.y * dims.z);
  let mean = textureLoad(meanTexel, vec3<u32>(0u), 0).x;
  let neighbour = vec3<u32>(min(texel.x + 1u, dims.x - 1u), texel.yz);
  let texelPair = vec2<f32>(textureLoad(src, texel, 0).x, textureLoad(src, neighbour, 0).x);
  packedRows[(gid.z * dims.y + gid.y) * rowWords + gid.x] = pack2x16float(texelPair / mean);
}
