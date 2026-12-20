/**
 * createFieldPipelines — the analytic field's seven render pipelines (field
 * splat, three HII splats, dust-column map, dust transmittance, dust-map
 * presentation) and every `layout: 'auto'` bind group built against them,
 * pulled from the resources `sync` is handed rather than pushed at allocation.
 * The pipelines themselves are data in `galaxyFieldPipelines.ts`.
 */
import type { HiiTier } from '../../starFormation/@types/HiiTier';

import { mapHiiTiers } from '../../starFormation/data/hiiTiers';
import { renderPipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import {
  dustMapPipeline,
  dustPresentPipeline,
  dustTransmitPipeline,
  fieldSplatPipeline,
  hiiErosionPipeline,
  hiiExtrasPipeline,
  hiiYoungPipeline,
} from './galaxyFieldPipelines';
import type { FieldBindGroups } from '../@types/FieldBindGroups';
import type { BindGroupResourceKey } from '../@types/BindGroupResourceKey';
import type { BindGroupRole } from '../@types/BindGroupRole';
import type { FieldBindGroupResources } from '../@types/FieldBindGroupResources';
import type { FieldPipelines } from '../@types/FieldPipelines';
import type { FieldPipelineDeps } from '../@types/FieldPipelineDeps';

/**
 * Which identity-bearing resources a role is built against — the "which bind
 * group does regrowing X touch" answer as one table instead of a rebuild
 * entry point per mover.
 */
const BIND_GROUP_DEPS: Record<BindGroupRole, readonly BindGroupResourceKey[]> = {
  dustMap: ['fieldComps'],
  dustTransmit: ['dustMap'],
  fieldSplat: ['fieldComps', 'dustTransmit'],
  hii: ['hiiComps', 'dustTransmit'],
  tiers: ['hiiComps', 'dustTransmit'],
  dustPresent: ['dustMap'],
};

export async function createFieldPipelines(deps: FieldPipelineDeps): Promise<FieldPipelines> {
  const {
    device,
    hdrFormat,
    dustMapFormat,
    fieldUbo,
    hiiUbo,
    tierUbo,
    ismMapGenerator,
    dustNoiseTex,
    dustNoiseSampler,
    warpNoiseTex,
    warpNoiseSampler,
    starGrainTex,
    starGrainSampler,
    dustMapSampler,
    dustRenormBuffer,
    armRenormBuffer,
    spurRenormBuffer,
  } = deps;

  // ---- field/HII splat pipelines: one instanced quad per component ----
  // fieldSplatPipe's own binding set — {0 u, 1 comps, 6 dustTransmitSmp, 15,
  // 16, 17 dustTransmitTex} — has no HII texture machinery at all, since
  // fieldSplat's own fragment never imports it. The HII fragments differ the
  // same way: young keeps the starGrainTerm branch only, {0,1,3,6,7,8,10,11,12,13,17};
  // erosion (the 'shells' AND 'dig' tiers, see hiiTierPipeline) its ridged-noise
  // term only, {0,1,4,5,6,17}; extras (background extras' concatenated mixture)
  // imports both, {0,1,3,4,5,6,7,8,10,11,12,13,17}.
  const [
    fieldSplatPipe,
    hiiYoungPipe,
    hiiErosionPipe,
    hiiExtrasPipe,
    dustMapPipe,
    dustTransmitPipe,
    dustPresentPipe,
  ] = await Promise.all([
    renderPipeline(device, fieldSplatPipeline(hdrFormat)),
    renderPipeline(device, hiiYoungPipeline(hdrFormat)),
    renderPipeline(device, hiiErosionPipeline(hdrFormat)),
    renderPipeline(device, hiiExtrasPipeline(hdrFormat)),
    renderPipeline(device, dustMapPipeline(dustMapFormat)),
    renderPipeline(device, dustTransmitPipeline(dustMapFormat)),
    renderPipeline(device, dustPresentPipeline(hdrFormat)),
  ]);

  function hiiTierPipeline(kind: HiiTier): GPURenderPipeline {
    return kind === 'young' ? hiiYoungPipe : hiiErosionPipe;
  }

  // ---- bind groups ----
  // A group holds the EXACT GPUBuffer/GPUTextureView objects it names, so each
  // resource that can regrow/recreate must trigger a rebuild rather than a
  // cached group living forever — `BIND_GROUP_DEPS` above plus `sync` below
  // are the one table/one walker doing that.
  function buildDustMapBindGroup(fieldCompsBuffer: GPUBuffer): GPUBindGroup {
    return device.createBindGroup({
      label: 'galaxy:dustMapBG',
      layout: dustMapPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: fieldUbo } },
        { binding: 1, resource: { buffer: fieldCompsBuffer } },
        { binding: 4, resource: dustNoiseTex.createView() },
        { binding: 5, resource: dustNoiseSampler },
        // The ISM-map detail term (dustDetail.wesl) reads the cartesian bake,
        // not the packed log-polar map.
        { binding: 3, resource: { buffer: ismMapGenerator.gridBuffer } },
        { binding: 7, resource: dustMapSampler },
        { binding: 8, resource: ismMapGenerator.cartesianTexture.createView() },
        // The Larson renorm scale — only dustMap/fragment.wesl imports
        // it, so 'layout: auto' adds this entry to dustMapPipe's bind group
        // alone (io.wesl's own doc for the same "only the shader that
        // imports a binding gains it" contract).
        { binding: 14, resource: { buffer: dustRenormBuffer } },
      ],
    });
  }

  // dustTransmit and dustPresent each get their own group though the entries
  // match: 'auto' layouts are per pipeline.
  function buildDustMapReaderBindGroup(
    pipe: GPURenderPipeline,
    label: string,
    dustMapView: GPUTextureView,
  ): GPUBindGroup {
    return device.createBindGroup({
      label,
      layout: pipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: fieldUbo } },
        { binding: 2, resource: dustMapView },
      ],
    });
  }

  function buildFieldSplatBindGroup(
    fieldCompsBuffer: GPUBuffer,
    dustTransmitView: GPUTextureView,
  ): GPUBindGroup {
    return device.createBindGroup({
      label: 'galaxy:fieldSplatBG',
      layout: fieldSplatPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: fieldUbo } },
        { binding: 1, resource: { buffer: fieldCompsBuffer } },
        // dustAttenuation.wesl's own two bindings: a FILTERED sample, since
        // the transmit target has the dust map's size, not this pass's.
        { binding: 6, resource: dustMapSampler },
        { binding: 17, resource: dustTransmitView },
        // The arm/spur renorm scales — only fieldSplat's two stages import
        // renorm.wesl, so 'layout: auto' adds these entries to
        // fieldSplatPipe's bind group alone (dustMapBG's own binding-14
        // precedent above).
        { binding: 15, resource: { buffer: armRenormBuffer } },
        { binding: 16, resource: { buffer: spurRenormBuffer } },
      ],
    });
  }

  // Every HII-buffer pass (the `hii:extras` draw AND each generalized
  // sub-tier) shares its dust-attenuated emission math (dustAttenuation.wesl's
  // `componentEmission`) against its own header and the shared `hiiComps`
  // storage buffer, differing ONLY in which uniform buffer binding 0 names.
  // `hiiExtrasPipe` alone also references 4/5 (extrasFragment.wesl imports
  // hiiNoiseTerm alongside starGrainTerm) — see the module header for why
  // handing this entry list to `hiiYoungPipe`'s layout would be a validation
  // error, not a no-op.
  function buildHiiFullBindGroup(
    ubo: GPUBuffer,
    label: string,
    pipe: GPURenderPipeline,
    hiiCompsBuffer: GPUBuffer,
    dustTransmitView: GPUTextureView,
  ): GPUBindGroup {
    const entries: GPUBindGroupEntry[] = [
      { binding: 0, resource: { buffer: ubo } },
      { binding: 1, resource: { buffer: hiiCompsBuffer } },
      { binding: 17, resource: dustTransmitView },
      { binding: 3, resource: { buffer: ismMapGenerator.gridBuffer } },
      { binding: 7, resource: dustMapSampler },
      { binding: 8, resource: ismMapGenerator.cartesianTexture.createView() },
    ];
    if (pipe === hiiExtrasPipe) {
      entries.push(
        { binding: 4, resource: dustNoiseTex.createView() },
        { binding: 5, resource: dustNoiseSampler },
      );
    }
    entries.push(
      { binding: 6, resource: dustMapSampler },
      // Star-grain volume — starGrain.wesl's YOUNG STARS branch, imported by
      // both youngFragment.wesl and extrasFragment.wesl's sign test;
      // erosionFragment.wesl does not (see `buildHiiErosionBindGroup`).
      { binding: 10, resource: starGrainTex.createView() },
      { binding: 11, resource: starGrainSampler },
      // Warp-noise volume — starGrain.wesl's own domain-warp displacement,
      // imported by the same file as starGrainTex above, so it rides the same
      // two pipelines and no others.
      { binding: 12, resource: warpNoiseTex.createView() },
      { binding: 13, resource: warpNoiseSampler },
    );
    return device.createBindGroup({ label, layout: pipe.getBindGroupLayout(0), entries });
  }

  // hiiErosionPipe (shells+dig): no starGrainTex/Smp (10/11) —
  // erosionFragment.wesl only ever imports hiiNoise.wesl's own
  // dustNoiseTex/Smp for its ridged-noise term, never the star-grain volume.
  function buildHiiErosionBindGroup(
    ubo: GPUBuffer,
    label: string,
    hiiCompsBuffer: GPUBuffer,
    dustTransmitView: GPUTextureView,
  ): GPUBindGroup {
    return device.createBindGroup({
      label,
      layout: hiiErosionPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: ubo } },
        { binding: 1, resource: { buffer: hiiCompsBuffer } },
        { binding: 17, resource: dustTransmitView },
        { binding: 4, resource: dustNoiseTex.createView() },
        { binding: 5, resource: dustNoiseSampler },
        { binding: 6, resource: dustMapSampler },
      ],
    });
  }

  const lastIdentity: {
    fieldComps: GPUBuffer | null;
    hiiComps: GPUBuffer | null;
    dustMap: GPUTextureView | null;
    dustTransmit: GPUTextureView | null;
  } = { fieldComps: null, hiiComps: null, dustMap: null, dustTransmit: null };

  /** What the last `sync` returned — a role whose inputs didn't move rides along unrebuilt. */
  let groups: FieldBindGroups | null = null;
  let tierGroups: Record<HiiTier, GPUBindGroup> | null = null;

  function sync(resources: FieldBindGroupResources): FieldBindGroups {
    const { fieldComps, hiiComps, dustMap, dustTransmit } = resources;
    const changed = new Set<BindGroupResourceKey>();
    if (!Object.is(lastIdentity.fieldComps, fieldComps)) {
      lastIdentity.fieldComps = fieldComps;
      changed.add('fieldComps');
    }
    if (!Object.is(lastIdentity.hiiComps, hiiComps)) {
      lastIdentity.hiiComps = hiiComps;
      changed.add('hiiComps');
    }
    if (!Object.is(lastIdentity.dustMap, dustMap)) {
      lastIdentity.dustMap = dustMap;
      changed.add('dustMap');
    }
    if (!Object.is(lastIdentity.dustTransmit, dustTransmit)) {
      lastIdentity.dustTransmit = dustTransmit;
      changed.add('dustTransmit');
    }

    const fresh = (role: BindGroupRole): boolean =>
      BIND_GROUP_DEPS[role].every((key) => !changed.has(key));

    const previous = groups;
    const tiers =
      tierGroups !== null && fresh('tiers')
        ? tierGroups
        : mapHiiTiers((kind) =>
            kind === 'young'
              ? buildHiiFullBindGroup(
                  tierUbo[kind],
                  `galaxy:hiiBG:${kind}`,
                  hiiYoungPipe,
                  hiiComps,
                  dustTransmit,
                )
              : buildHiiErosionBindGroup(
                  tierUbo[kind],
                  `galaxy:hiiBG:${kind}`,
                  hiiComps,
                  dustTransmit,
                ),
          );
    tierGroups = tiers;
    groups = {
      dustMap:
        previous !== null && fresh('dustMap')
          ? previous.dustMap
          : buildDustMapBindGroup(fieldComps),
      dustTransmit:
        previous !== null && fresh('dustTransmit')
          ? previous.dustTransmit
          : buildDustMapReaderBindGroup(dustTransmitPipe, 'galaxy:dustTransmitBG', dustMap),
      fieldSplat:
        previous !== null && fresh('fieldSplat')
          ? previous.fieldSplat
          : buildFieldSplatBindGroup(fieldComps, dustTransmit),
      dustPresent:
        previous !== null && fresh('dustPresent')
          ? previous.dustPresent
          : buildDustMapReaderBindGroup(dustPresentPipe, 'galaxy:dustPresentBG', dustMap),
      hii:
        previous !== null && fresh('hii')
          ? previous.hii
          : buildHiiFullBindGroup(hiiUbo, 'galaxy:hiiBG', hiiExtrasPipe, hiiComps, dustTransmit),
      tier: (kind) => tiers[kind],
    };
    return groups;
  }

  return {
    fieldSplatPipe,
    hiiYoungPipe,
    hiiErosionPipe,
    hiiExtrasPipe,
    dustMapPipe,
    dustTransmitPipe,
    dustPresentPipe,
    hiiTierPipeline,
    sync,
  };
}
