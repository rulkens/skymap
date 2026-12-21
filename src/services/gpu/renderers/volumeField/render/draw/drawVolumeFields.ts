import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { VolumeFieldDrawArgs } from '../../@types/VolumeFieldDrawArgs';
import type { VolumeFieldDef } from '../../@types/VolumeFieldDef';
import type { VolumeLevelsDef } from '../../@types/VolumeLevelsDef';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { sampler } from '../../../../resources/sampler';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { JITTER_INDEX_WRAP } from '../../data/jitterIndexWrap';
import { VOLUME_FADE_UNIFORMS } from '../../data/volumeFadeUniforms';
import { VOLUME_PALETTE_SAMPLER } from '../../data/volumePaletteSampler';
import { VOLUME_REGION_SAMPLER } from '../../data/volumeRegionSampler';
import { VOLUME_REGION_UNIFORMS } from '../../data/volumeRegionUniforms';
import { VOLUME_SAMPLER } from '../../data/volumeSampler';
import { VOLUME_UNIFORMS } from '../../data/volumeUniforms';
import { syncVolumePalette } from '../../utils/syncVolumePalette';
import { FADE_UNIFORMS_LAYOUT } from '../../../../bindGroupLayouts/fadeUniforms';
import { VOLUME_FIELD_LAYOUT } from '../layouts/volumeFieldLayout';
import { VOLUME_REGION_LAYOUT } from '../layouts/volumeRegionLayout';

// `writeBuffer` copies at call time, so one scratch serves every field of every call.
const uniformScratch = new Float32Array(VOLUME_UNIFORMS.size / 4);
const regionScratch = new Float32Array(VOLUME_REGION_UNIFORMS.size / 4);
const fadeScratch = new Float32Array(VOLUME_FADE_UNIFORMS.size / 4);
const NO_FADE = [0, 0, 0] as const;

/**
 * One additive raymarch per active field, scaled by the blend constant `inputs.weight`. Below
 * weight 1 one decay triangle first scales the target by (1 - w), so the target holds a running
 * mean; at 1 the executor has just cleared it. `levels` is declared only while a field shows
 * levels (`settingsOf(id).showLevels`) and supplies that field's pipeline.
 */
export const drawVolumeFields: DrawFn<
  VolumeFieldDef,
  [levels: Ready<VolumeLevelsDef> | undefined, args: VolumeFieldDrawArgs<string>]
> = (pass, field, levels, args) => {
  const { device, pipelines, resources } = field;
  const { settingsOf, fadeOpacityOf, regionOf, inputs } = args;
  // WebGPU's default blend constant is 0, which would erase every field.
  const w = inputs.weight;
  pass.setBlendConstant({ r: w, g: w, b: w, a: w });
  if (w < 1) {
    pass.setPipeline(pipelines.decay);
    pass.draw(3);
  }
  const { cube } = resources;
  pass.setVertexBuffer(0, cube.vertex[0]!);
  pass.setIndexBuffer(cube.index, cube.indexFormat);
  const jitterIndex = inputs.jitterIndex % JITTER_INDEX_WRAP;
  const volumeSampler = sampler(device, VOLUME_SAMPLER);
  const paletteSampler = sampler(device, VOLUME_PALETTE_SAMPLER);
  const regionSampler = sampler(device, VOLUME_REGION_SAMPLER);
  for (const [key, e] of resources.fields) {
    const id = key;
    const s = settingsOf(id);
    // Before the skip gate: a palette changed while the field was off must show the moment it
    // is back on.
    syncVolumePalette(device, e, s.paletteId);
    // As `hasActiveVolumeFields`. A just-enabled field skips only its first tick at opacity 0:
    // the in-flight fade wakes the loop.
    const opacity = fadeOpacityOf(id);
    if (opacity <= 0 || s.intensity <= 0) continue;
    writeUniforms(VOLUME_UNIFORMS, uniformScratch, {
      cam: { viewProj: args.viewProj, viewportPx: args.viewportPx, pxPerRad: args.pxPerRad },
      modelMatrix: e.modelMatrix,
      invModelMatrix: e.invModelMatrix,
      cameraPosWorld: args.cameraPosWorld,
      intensity: s.intensity,
      densityScale: s.densityScale,
      contrast: s.contrast,
      contrastCenter: e.contrastCenter,
      envelopeInner: e.envelopeInner,
      envelopeOuter: e.envelopeOuter,
      exposure: s.exposure,
      trim: s.trim,
      jitterIndex,
      steps: inputs.steps,
      gain: e.volume.gain,
      baseVoxelMpc: e.volume.placement.voxelSize,
      nativeBoxOffset: e.volume.nativeBox.offset,
      nativeBoxScale: e.volume.nativeBox.scale,
    });
    device.queue.writeBuffer(e.uniformBuffer, 0, uniformScratch);
    writeUniforms(VOLUME_FADE_UNIFORMS, fadeScratch, { opacity });
    device.queue.writeBuffer(e.fadeBuffer, 0, fadeScratch);

    const region = regionOf(id);
    const bound = region ? resources.regions.get(id) : undefined;
    if (region && bound) {
      // The fade members stay 0 while steady.
      const fade = region.fade;
      writeUniforms(VOLUME_REGION_UNIFORMS, regionScratch, {
        settledLo: region.settledLo,
        voxelMpc: region.voxelMpc,
        settledHi: region.settledHi,
        fadeW: fade ? fade.w : 0,
        texScale: region.texScale,
        intoLo: fade ? fade.intoLo : NO_FADE,
        intoHi: fade ? fade.intoHi : NO_FADE,
        outLo: fade ? fade.outLo : NO_FADE,
        outHi: fade ? fade.outHi : NO_FADE,
      });
      device.queue.writeBuffer(bound.uniformBuffer, 0, regionScratch);
    }
    const variant = !bound ? 0 : region?.fade ? 2 : 1;
    const march = `march${variant}` as const;
    pass.setPipeline(s.showLevels && levels ? levels.pipelines[march] : pipelines[march]);
    pass.setBindGroup(
      0,
      cachedBindGroup(
        device,
        VOLUME_FIELD_LAYOUT,
        e.uniformBuffer,
        e.volume.texture,
        volumeSampler,
        e.paletteTexture,
        paletteSampler,
        resources.jitterMask,
      ),
    );
    pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, e.fadeBuffer));
    pass.setBindGroup(
      2,
      bound
        ? cachedBindGroup(
            device,
            VOLUME_REGION_LAYOUT,
            bound.uniformBuffer,
            bound.view,
            regionSampler,
          )
        : cachedBindGroup(
            device,
            VOLUME_REGION_LAYOUT,
            resources.placeholderUniforms,
            resources.placeholderTexture,
            regionSampler,
          ),
    );
    pass.drawIndexed(cube.indexCount);
  }
};
