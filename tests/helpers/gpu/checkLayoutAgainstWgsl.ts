/**
 * checkLayoutAgainstWgsl: throws when an explicit pipeline layout and the
 * pipeline's WGSL disagree, the way a real GPU does at pipeline creation.
 * A binding needs an entry only when the stage's entry point reaches it. An
 * entry with no declaration passes: the WESL linker drops unreferenced
 * declarations, and a layout may be a superset of what the shader uses.
 * Not checked: visibility; a filtering sampler needing a 'float' texture
 * sample type; view-format filterability (at createBindGroup).
 */

import { reachableCode, wgslBindings, type WgslBinding } from './wgslBindings';

export type PipelineStage = {
  readonly code: string;
  readonly stage: 'vertex' | 'fragment' | 'compute';
  readonly entryPoint?: string;
};

function mismatch(entry: GPUBindGroupLayoutEntry, d: WgslBinding): string | null {
  if (d.kind === 'uniform' || d.kind === 'storage' || d.kind === 'read-only-storage') {
    return (entry.buffer?.type ?? (entry.buffer ? 'uniform' : undefined)) === d.kind
      ? null
      : `WGSL declares '${d.name}' as ${d.kind}`;
  }
  if (d.kind === 'sampler') {
    const type = entry.sampler?.type ?? (entry.sampler ? 'filtering' : undefined);
    const ok = d.comparison
      ? type === 'comparison'
      : type === 'filtering' || type === 'non-filtering';
    return ok
      ? null
      : `WGSL declares '${d.name}' as ${d.comparison ? 'sampler_comparison' : 'sampler'}`;
  }
  if (d.kind === 'storageTexture') {
    const s = entry.storageTexture;
    const ok =
      s !== undefined &&
      s.format === d.format &&
      ((s.access ?? 'write-only') === d.access ||
        (s.access === 'read-write' && d.access === 'write-only')) &&
      (s.viewDimension ?? '2d') === d.viewDimension;
    return ok
      ? null
      : `WGSL declares '${d.name}' as a ${d.access} ${d.format} ${d.viewDimension} storage texture`;
  }
  const t = entry.texture;
  const sampleType = t?.sampleType ?? 'float';
  const sampleOk =
    d.sampleType === 'depth'
      ? sampleType === 'depth'
      : d.sampleType === 'f32'
        ? sampleType === 'float' || sampleType === 'unfilterable-float' || sampleType === 'depth'
        : sampleType === (d.sampleType === 'i32' ? 'sint' : 'uint');
  const ok =
    t !== undefined &&
    sampleOk &&
    (t.viewDimension ?? '2d') === d.viewDimension &&
    (t.multisampled ?? false) === d.multisampled;
  return ok
    ? null
    : `WGSL declares '${d.name}' as a ${d.sampleType} ${d.multisampled ? 'multisampled ' : ''}${d.viewDimension} texture`;
}

export function checkLayoutAgainstWgsl(
  label: string,
  groups: readonly (readonly GPUBindGroupLayoutEntry[])[],
  stages: readonly PipelineStage[],
): void {
  const modules = stages.map((st) => wgslBindings(st.code));
  const fail = (g: number, b: number, why: string): never => {
    throw new Error(`pipeline '${label}': @group(${g}) @binding(${b}): ${why}`);
  };
  groups.forEach((entries, g) => {
    for (const entry of entries) {
      const declared = modules.flatMap((m) =>
        m.filter((d) => d.group === g && d.binding === entry.binding),
      );
      for (const d of declared) {
        const why = mismatch(entry, d);
        if (why) fail(g, entry.binding, `layout entry differs: ${why}`);
      }
    }
  });
  stages.forEach((st, i) => {
    const reached = reachableCode(st.code, st.stage, st.entryPoint);
    for (const d of modules[i]!) {
      if (!new RegExp(`\\b${d.name}\\b`).test(reached)) continue;
      if (!groups[d.group]?.some((e) => e.binding === d.binding))
        fail(d.group, d.binding, `WGSL uses '${d.name}' but the layout has no such entry`);
    }
  });
}
