import type { VolumeFieldRenderer } from '../@types/VolumeFieldRenderer';
import { destroyVolumeField } from './destroyVolumeField';

/** Fade identities are core's, seeded at boot and kept across unload: only GPU resources go. */
export function unloadVolumeField(renderer: VolumeFieldRenderer, id: string): void {
  const field = renderer.resources.fields.get(id);
  if (!field) return;
  destroyVolumeField(field);
  renderer.resources.fields.delete(id);
}
