/**
 * diskOverlay — pure helpers for the disk-overlay ellipse in the curator UI.
 *
 * All coordinates are in SOURCE-image pixels.  No DOM, no React.
 *
 * PA convention (matches deprojectDisk's θ exactly):
 *   paDeg = angle of the disk MAJOR axis, measured from +X (image right)
 *   toward +Y (image down, because the image frame is y-down).  A new disk is
 *   drawn in [0,180); past 180 it names the other END of the axis, which turns
 *   the committed picture end for end (see RecipeDisk.paDeg).
 *
 *   majorUnit = [cos(paDeg), sin(paDeg)]
 *   minorUnit = [-sin(paDeg), cos(paDeg)]
 *
 * Spot-check against deprojectDisk:
 *   θ=0  → major is +X (horizontal); M scales image-Y (the minor axis). ✓
 *   θ=90 → major is +Y (vertical);   M scales image-X (the minor axis). ✓
 *
 * Because the minor handle lives along minorUnit and the round-trip
 * axisRatioFromMinorDrag(minorAxisHandle(disk, r)) must recover r, these
 * helpers are each other's inverse at the geometry level.
 */

import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';
import type { RecipeDisk } from '../plugin/recipe';

/**
 * Wrap an angle (degrees) into [0, 180).
 * A position angle is axially symmetric — 180° is the same axis as 0° — so
 * [0, 180) is the canonical half-turn domain.  The double-modulo pattern
 * handles negative inputs correctly (JavaScript % is remainder, not modulo).
 */
function normalizePa(deg: number): number {
  return ((deg % 180) + 180) % 180;
}

/**
 * Build disk geometry from a centre→edge drag, all in source-image pixels.
 *
 *   radiusPx = distance from centre to edge.
 *   paDeg    = normalizePa(atan2(dy, dx) in degrees),
 *              where dy = edge.y − centre.y, dx = edge.x − centre.x.
 *
 * A zero-length drag returns radiusPx=0 and paDeg=0 (atan2(0,0) is 0 in
 * most implementations; the caller should guard against a zero-radius disk
 * before committing the annotation to a recipe).
 */
export function diskFromDrag(
  centerPx: Vec2,
  edgePx: Vec2,
): { centerPx: Vec2; radiusPx: number; paDeg: number } {
  const dx = edgePx[0] - centerPx[0];
  const dy = edgePx[1] - centerPx[1];
  const radiusPx = Math.hypot(dx, dy);
  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;
  const paDeg = normalizePa(angleDeg);
  return { centerPx, radiusPx, paDeg };
}

/**
 * The disk after its major-axis handle is dragged to pointPx. Unlike a new
 * disk the angle is not wrapped: the handle is one END of the axis.
 */
export function dragMajorHandle(disk: RecipeDisk, pointPx: Vec2): RecipeDisk {
  const dx = pointPx[0] - disk.centerPx[0];
  const dy = pointPx[1] - disk.centerPx[1];
  const paDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  return { ...disk, radiusPx: Math.hypot(dx, dy), paDeg };
}

/**
 * Major-axis handle endpoint (source px) — the point at the far end of the
 * major axis where the edge-drag handle lives.
 *
 *   handle = centre + radiusPx * majorUnit
 *   majorUnit = [cos(paDeg), sin(paDeg)]
 *
 * Symmetric round-trip: diskFromDrag(disk.centerPx, majorAxisHandle(disk))
 * recovers disk.radiusPx and disk.paDeg (modulo floating-point precision).
 */
export function majorAxisHandle(disk: RecipeDisk): Vec2 {
  const rad = (disk.paDeg * Math.PI) / 180;
  return [
    disk.centerPx[0] + disk.radiusPx * Math.cos(rad),
    disk.centerPx[1] + disk.radiusPx * Math.sin(rad),
  ];
}

/**
 * Minor-axis handle endpoint (source px) for rendering the perpendicular
 * handle in the overlay UI.
 *
 *   handle = centre + radiusPx * axisRatio * minorUnit
 *   minorUnit = [-sin(paDeg), cos(paDeg)]
 *
 * The handle is placed along the minor axis at the scaled minor-axis edge.
 * Rendering both this point and the major-axis edge gives the user two
 * draggable handles to set both disk size (radiusPx) and shape (axisRatio).
 */
export function minorAxisHandle(disk: RecipeDisk, axisRatio: number): Vec2 {
  const rad = (disk.paDeg * Math.PI) / 180;
  const minorX = -Math.sin(rad);
  const minorY = Math.cos(rad);
  const scale = disk.radiusPx * axisRatio;
  return [disk.centerPx[0] + scale * minorX, disk.centerPx[1] + scale * minorY];
}

/**
 * axisRatio implied by dragging the minor handle to pointPx.
 *
 *   v = pointPx − centre
 *   axisRatio = |v · minorUnit| / radiusPx
 *
 * The absolute value handles the case where the user drags to the opposite
 * side of the centre (both ends of the minor axis are equivalent).
 * Clamped to (ε, 1] — a zero-length drag would produce 0, yielding a
 * degenerate line; ε=1e-6 keeps the value positive and finite.  The upper
 * bound of 1 prevents an "over-round" annotation that implies face-on even
 * when the major drag was clearly elongated.
 */
export function axisRatioFromMinorDrag(disk: RecipeDisk, pointPx: Vec2): number {
  const epsilon = 1e-6;
  const rad = (disk.paDeg * Math.PI) / 180;
  const minorX = -Math.sin(rad);
  const minorY = Math.cos(rad);
  const vx = pointPx[0] - disk.centerPx[0];
  const vy = pointPx[1] - disk.centerPx[1];
  const dot = Math.abs(vx * minorX + vy * minorY);
  const raw = dot / disk.radiusPx;
  return Math.min(1, Math.max(epsilon, raw));
}

/**
 * Scale a disk annotation uniformly about the source origin.
 *
 * The disk's centre + radius are source pixels, so a resumed source returned at
 * a different resolution must scale them by the same ratio the crop uses (see
 * rescaleCrop) to keep the overlay co-registered with the crop and the image.
 * paDeg (an angle), axisRatio and margin (dimensionless ratios) are all
 * scale-invariant and pass through untouched.
 */
export function rescaleDisk(disk: RecipeDisk, scale: number): RecipeDisk {
  return {
    ...disk,
    centerPx: [disk.centerPx[0] * scale, disk.centerPx[1] * scale],
    radiusPx: disk.radiusPx * scale,
    ...(disk.erase !== undefined && {
      erase: disk.erase.map((e) => ({
        ...e,
        centerPx: [e.centerPx[0] * scale, e.centerPx[1] * scale] as [number, number],
        radiusPx: e.radiusPx * scale,
      })),
    }),
  };
}

/**
 * Axis-aligned, PRE-rotation source-px geometry of the deproject crop's
 * preview rect — the curator's live view of what the deproject crop will
 * frame.
 *
 *   width  = 2·radiusPx·(1 + margin)   (disk diameter plus margin per side)
 *   height = width·aspect              (aspect = height/width = b/a)
 *   x, y   = top-left so the rect is centred on disk.centerPx
 *
 * This is seedDeprojectCrop's rectangle without its two view-specific
 * adjustments: the centre is NOT clamped to bounds, and no rotation is
 * baked in.  The overlay renders the rect with an SVG `rotate(paDeg, …)`
 * transform so the rotation is purely a DOM concern, leaving this helper
 * a pure, frame-agnostic rectangle.  Wrapping seedDeprojectCrop instead
 * would force us to un-clamp and strip its rotationDeg, so we compute the
 * shared diameter+margin formula directly.
 */
export function deprojectPreviewRect(
  disk: RecipeDisk,
  aspect: number,
  margin: number,
): { x: number; y: number; width: number; height: number } {
  const width = 2 * disk.radiusPx * (1 + margin);
  const height = width * aspect;
  return {
    x: disk.centerPx[0] - width / 2,
    y: disk.centerPx[1] - height / 2,
    width,
    height,
  };
}
