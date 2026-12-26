import type { MapLayerKind } from '../../@types/rendering/resources/MapLayerKind';
import { bodyTextureFormat } from './bodyTextureFormat';

/** The one GPU format per map-layer kind: the body kinds' (`bodyTextureFormat`), and sRGB for a ring strip. */
export function mapLayerFormat(kind: MapLayerKind): GPUTextureFormat {
  return kind === 'ring' ? 'rgba8unorm-srgb' : bodyTextureFormat(kind);
}
