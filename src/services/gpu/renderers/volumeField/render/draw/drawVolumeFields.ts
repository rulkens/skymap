import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { VolumeFieldDrawArgs } from '../../@types/VolumeFieldDrawArgs';
import type { VolumeFieldDef } from '../../@types/VolumeFieldDef';
import type { VolumeLevelsDef } from '../../@types/VolumeLevelsDef';
import { resourcesFor } from '../../../../resources/resourcesFor';
import { textureView } from '../../../../resources/textureView';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { sampler } from '../../../../resources/sampler';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { JITTER_INDEX_WRAP } from '../../data/jitterIndexWrap.constants';
import { VOLUME_FADE_UNIFORMS } from '../../data/volumeFadeUniforms.constants';
import { VOLUME_PALETTE_SAMPLER } from '../../data/volumePaletteSampler.constants';
import { VOLUME_REGION_SAMPLER } from '../../data/volumeRegionSampler.constants';
import { VOLUME_REGION_UNIFORMS } from '../../data/volumeRegionUniforms.constants';
import { VOLUME_SAMPLER } from '../../data/volumeSampler.constants';
import { VOLUME_UNIFORMS } from '../../data/volumeUniforms.constants';
import { volumePaletteLut } from '../../utils/volumePaletteLut';
import { FADE_UNIFORMS_LAYOUT } from '../../../../bindGroupLayouts/fadeUniforms';
import { VOLUME_FIELD_LAYOUT } from '../layouts/volumeFieldLayout';
import { VOLUME_REGION_LAYOUT } from '../layouts/volumeRegionLayout';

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
  const { fields, settingsOf, fadeOpacityOf, regionOf, inputs } = args;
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
  for (const e of fields) {
    const id = e.id;
    const s = settingsOf(id);
    // As `hasActiveVolumeFields`. A just-enabled field skips only its first tick at opacity 0:
    // the in-flight fade wakes the loop.
    const opacity = fadeOpacityOf(id);
    if (opacity <= 0 || s.intensity <= 0) continue;
    const own = resourcesFor(device, resources.fields, id);
    writeUniformBuffer(device, own.uniforms, VOLUME_UNIFORMS, {
      cam: { viewProj: args.viewProj, viewportPx: args.viewportPx, pxPerRad: args.pxPerRad },
      modelMatrix: e.volume.modelMatrix,
      invModelMatrix: e.volume.invModelMatrix,
      cameraPosWorld: args.cameraPosWorld,
      intensity: s.intensity,
      densityScale: s.densityScale,
      contrast: s.contrast,
      contrastCenter: e.contrastCenter,
      envelopeInner: e.envelope.inner,
      envelopeOuter: e.envelope.outer,
      exposure: s.exposure,
      trim: s.trim,
      jitterIndex,
      steps: inputs.steps,
      gain: e.volume.gain,
      baseVoxelMpc: e.volume.placement.voxelSize,
      nativeBoxOffset: e.volume.nativeBox.offset,
      nativeBoxScale: e.volume.nativeBox.scale,
    });
    writeUniformBuffer(device, own.fade, VOLUME_FADE_UNIFORMS, { opacity });

    const region = regionOf(id);
    const bound = region && e.region ? resourcesFor(device, resources.regions, id) : undefined;
    if (region && e.region && bound) {
      // The fade members stay 0 while steady.
      const fade = region.fade;
      writeUniformBuffer(device, bound.uniforms, VOLUME_REGION_UNIFORMS, {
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
    }
    const variant = !bound ? 0 : region?.fade ? 2 : 1;
    const march = `march${variant}` as const;
    pass.setPipeline(s.showLevels && levels ? levels.pipelines[march] : pipelines[march]);
    pass.setBindGroup(
      0,
      cachedBindGroup(
        device,
        VOLUME_FIELD_LAYOUT,
        own.uniforms,
        e.volume.texture,
        volumeSampler,
        volumePaletteLut(field, s.paletteId),
        paletteSampler,
        resources.jitterMask,
      ),
    );
    pass.setBindGroup(1, cachedBindGroup(device, FADE_UNIFORMS_LAYOUT, own.fade));
    pass.setBindGroup(
      2,
      bound && e.region
        ? cachedBindGroup(
            device,
            VOLUME_REGION_LAYOUT,
            bound.uniforms,
            textureView(e.region, {}),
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
