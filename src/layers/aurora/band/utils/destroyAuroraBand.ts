import type { AuroraBand } from '../@types/AuroraBand';

/** Frees a band's two textures and two buffers. */
export function destroyAuroraBand(band: AuroraBand): void {
  band.field.destroy();
  band.footprint.destroy();
  band.linePoints.destroy();
  band.lineAttributes.destroy();
}
