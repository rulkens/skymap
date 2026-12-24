import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** The share of sunlight the body returns at full phase: its measured value, else its tint's Rec.709 luminance. */
export function bodyGeometricAlbedo(body: {
  readonly albedo?: Readonly<Vec3>;
  readonly geometricAlbedo?: number;
}): number {
  if (body.geometricAlbedo !== undefined) return body.geometricAlbedo;
  const [r, g, b] = body.albedo!;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
