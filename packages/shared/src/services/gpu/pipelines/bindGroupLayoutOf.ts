import type { BindingOverrides } from '../../../@types/rendering/pipelines/BindingOverrides';
import type { EntryBindings } from '../../../@types/rendering/pipelines/EntryBindings';
import type { EntryNames } from '../../../@types/rendering/pipelines/EntryNames';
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
 * `{ entry }` builds the layout of one entry point of a shared module: only the variables that
 * entry reaches (through helper calls), at its stage, so a module with several compute entries
 * gets a layout per entry instead of one hand-written copy. Module-level consts only (ESLint-enforced): the layout caches key on this object's identity.
 */
export function bindGroupLayoutOf<
  const T extends BoundShader | readonly BoundShader[],
  const G extends number,
  const E extends EntryNames<T> = never,
>(
  shader: T,
  group: G & ShaderGroups<T>,
  overrides: BindingOverrides<GroupBindings<NoInfer<T>, NoInfer<G>>> = {},
  options: { readonly entry: E } | undefined = undefined,
): NamedBindGroupLayout<[E] extends [never] ? GroupBindings<T, G> : EntryBindings<T, G, E>> {
  const entry: string | undefined = options?.entry;
  const shaders: readonly BoundShader[] = 'label' in shader ? [shader] : shader;
  const index: number = group as G;
  const byBinding = new Map<number, NamedWeslBinding>();
  for (const { label, bindings } of shaders) {
    for (const [name, row] of Object.entries((bindings as unknown as WeslBindings)[index] ?? {})) {
      const stage = entry === undefined ? row.visibility : row.entries[entry];
      if (stage === undefined) continue;
      const seen = byBinding.get(row.binding);
      if (seen && seen.name !== name) {
        throw new Error(
          `${label}: binding ${row.binding} is '${name}' here, '${seen.name}' elsewhere`,
        );
      }
      byBinding.set(row.binding, {
        ...row,
        name,
        visibility: stage | (seen?.visibility ?? 0),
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
    label: `${shaders[0]!.label}@group${group}${entry === undefined ? '' : `:${entry}`}`,
    entries: rows.map((row) =>
      entryOf(row, (overrides as Record<string, LooseBindingOverride>)[row.name] ?? {}),
    ),
    vars: Object.fromEntries(rows.map(({ name, ...row }) => [name, row])),
    order: rows.map((row) => row.name),
    __brand: 'BindGroupLayoutSpec' as const,
  }) as never;
}
