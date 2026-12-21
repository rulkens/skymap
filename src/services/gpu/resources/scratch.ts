import type { ScratchSpec } from '../../../@types/rendering/resources/ScratchSpec';

export function scratch(label: string, bytes: number): ScratchSpec {
  return { kind: 'scratch', label, bytes };
}
