import type { BindingOverrides } from '../../../@types/rendering/pipelines/BindingOverrides';
import type { BoundShader } from '../../../@types/rendering/pipelines/BoundShader';
import type { GroupBindings } from '../../../@types/rendering/pipelines/GroupBindings';
import type { NamedBindGroupLayout } from '../../../@types/rendering/pipelines/NamedBindGroupLayout';
import type { ShaderGroups } from '../../../@types/rendering/pipelines/ShaderGroups';
import type { WeslBindings } from '../../../@types/rendering/pipelines/WeslBindings';
import type { LooseBindingOverride } from '../../../@types/rendering/pipelines/LooseBindingOverride';
import type { NamedWeslBinding } from '../../../@types/rendering/pipelines/NamedWeslBinding';

function entryOf(row: NamedWeslBinding, override: LooseBindingOverride) {
  const { binding } = row;
  const visibility = row.visibility | (override.visibility ?? 0);
  switch (row.kind) {
    case 'uniform':
      return {
        binding,
        visibility,
        buffer: { type: 'uniform', hasDynamicOffset: override.hasDynamicOffset },
      } satisfies GPUBindGroupLayoutEntry;
    case 'storage':
      return {
        binding,
        visibility,
        buffer: {
          type: row.access === 'read' ? 'read-only-storage' : 'storage',
          hasDynamicOffset: override.hasDynamicOffset,
        },
      } satisfies GPUBindGroupLayoutEntry;
    case 'texture':
      return {
        binding,
        visibility,
        texture: {
          sampleType: override.sampleType ?? row.sampleType,
          viewDimension: row.viewDimension,
          multisampled: row.multisampled,
        },
      } satisfies GPUBindGroupLayoutEntry;
    case 'storageTexture':
      return {
        binding,
        visibility,
        storageTexture: {
          access: row.access,
          format: row.format,
          viewDimension: row.viewDimension,
        },
      } satisfies GPUBindGroupLayoutEntry;
    case 'sampler':
      return {
        binding,
        visibility,
        sampler: { type: override.type ?? row.type },
      } satisfies GPUBindGroupLayoutEntry;
    case 'externalTexture':
      return { binding, visibility, externalTexture: {} } satisfies GPUBindGroupLayoutEntry;
  }
}

/**
 * The layout of bind group `group`, read from the linked shader(s) instead of written by hand:
 * every variable becomes the entry its WGSL type says, visible to the stages that use it. Pass
 * both modules of a render pipeline (`[VERTEX, FRAGMENT]`): each declares the variables it uses,
 * under one name per binding, and the stages are merged. `overrides` is for what WGSL cannot
 * say (`{ lut: { sampleType: 'unfilterable-float' } }` for an r32float texture, a dynamic offset,
 * stages for a layout shared by pipelines whose shaders differ) and each use needs a `//` reason.
 * Module-level consts only (ESLint-enforced): the layout caches key on this object's identity.
 */
export function bindGroupLayoutOf<
  const T extends BoundShader | readonly BoundShader[],
  const G extends number,
>(
  shader: T,
  group: G & ShaderGroups<T>,
  overrides: BindingOverrides<GroupBindings<NoInfer<T>, NoInfer<G>>> = {},
): NamedBindGroupLayout<GroupBindings<T, G>> {
  const shaders: readonly BoundShader[] = 'label' in shader ? [shader] : shader;
  const index: number = group as G;
  const byBinding = new Map<number, NamedWeslBinding>();
  for (const { label, bindings } of shaders) {
    for (const [name, row] of Object.entries((bindings as WeslBindings)[index] ?? {})) {
      const seen = byBinding.get(row.binding);
      if (seen && seen.name !== name) {
        throw new Error(
          `${label}: binding ${row.binding} is '${name}' here, '${seen.name}' elsewhere`,
        );
      }
      byBinding.set(row.binding, {
        ...row,
        name,
        visibility: row.visibility | (seen?.visibility ?? 0),
      });
    }
  }
  const rows = [...byBinding.values()].sort((a, b) => a.binding - b.binding);
  const known = new Set(rows.map((row) => row.name));
  for (const name of Object.keys(overrides)) {
    if (!known.has(name))
      throw new Error(`bindGroupLayoutOf: no variable '${name}' in group ${group}`);
  }
  return Object.freeze({
    label: `${shaders[0]!.label}@group${group}`,
    entries: rows.map((row) =>
      entryOf(row, (overrides as Record<string, LooseBindingOverride>)[row.name] ?? {}),
    ),
    vars: Object.fromEntries(rows.map(({ name, ...row }) => [name, row])),
    order: rows.map((row) => row.name),
    __brand: 'BindGroupLayoutSpec' as const,
  }) as unknown as NamedBindGroupLayout<GroupBindings<T, G>>;
}
