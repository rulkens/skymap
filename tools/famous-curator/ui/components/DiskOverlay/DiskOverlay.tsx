import { useRef, useCallback, useState, useEffect, type ReactNode } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { RecipeDisk } from '../../../plugin/recipe';
import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';
import {
  diskFromDrag,
  dragMajorHandle,
  majorAxisHandle,
  minorAxisHandle,
  axisRatioFromMinorDrag,
  deprojectPreviewRect,
} from '../../diskOverlay';
import {
  DEPROJECT_MIN_AXIS_RATIO,
  DEFAULT_DISK_MARGIN,
} from '../../../../../src/data/galaxyCatalog/famousCalibration';
import styles from './DiskOverlay.module.css';
import { HANDLE_RADIUS_SCREEN } from './data/handleRadiusScreen.constant';
import type { DiskDragState } from '../../../@types/crop/DiskDragState';
import type { DiskHandle } from '../../../@types/crop/DiskHandle';

export type DiskOverlayProps = {
  readonly source: { width: number; height: number; previewUrl: string };
  readonly disk: RecipeDisk | undefined;
  /**
   * Catalog-derived axis ratio (b/a) from the seed's HyperLEDA enrichment.
   * Pre-fills the minor axis and seeds the deproject toggle on first creation;
   * the user can override by dragging the minor handle.
   */
  readonly catalogAxisRatio?: number | undefined;
  readonly interactive: boolean;
  readonly onDiskChange: (d: RecipeDisk) => void;
  /** Locked aspect (height/width = b/a) for the preview rect; absent ⇒ no preview drawn. */
  readonly deprojectAspect?: number | undefined;
  /** Seed margin for the preview-rect framing; DEFAULT_DISK_MARGIN when absent. */
  readonly margin?: number | undefined;
};

/**
 * Convert a pointer event's client coords to source-image px.
 *
 * Divides each axis separately so the conversion is correct for non-square
 * sources — a 1000×500 source mapped onto a 200×100 CSS element has
 * scale-x=5 and scale-y=5, but a 1000×800 source mapped onto 200×160 also
 * has different pixel densities per axis when preserveAspectRatio="none"
 * is NOT used (and the image may be letter-boxed by the browser).
 * Computing per-axis scales from getBoundingClientRect ensures we always
 * land on the correct source pixel regardless of container or page zoom.
 */
function toSourcePx(
  e: PointerEvent,
  svgEl: SVGSVGElement,
  source: { width: number; height: number },
): Vec2 {
  const rect = svgEl.getBoundingClientRect();
  return [
    (e.clientX - rect.left) / (rect.width / source.width),
    (e.clientY - rect.top) / (rect.height / source.height),
  ];
}

/**
 * The galaxy disc over the source image: an ellipse with centre, major and minor handles; a
 * press-drag-release on the background draws a new one. All geometry is in SOURCE-image pixels, the
 * SVG's viewBox units.
 *
 * @note With `interactive` false (crop mode) the SVG takes no pointer events, so the crop handles
 * beneath get them.
 * @note The drag is a ref, not state, as in CropCanvas, with pointer capture to hold it.
 */
function DiskOverlay(props: DiskOverlayProps): ReactNode {
  const { source, disk, catalogAxisRatio, interactive, onDiskChange, deprojectAspect, margin } =
    props;
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DiskDragState | null>(null);

  // Live display scale (rendered px per source px).  Tracked so screen-constant
  // handle radii can be expressed in the SVG's source-px user units; a
  // ResizeObserver keeps it correct across window resizes and layout shifts.
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setScale(rect.width / source.width);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [source.width]);

  // ── Pointer handlers ────────────────────────────────────────────────────

  const onSvgPointerDown = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      if (!interactive || !svgRef.current) return;
      // Only respond to background clicks — handle pointerdowns call
      // stopPropagation so they don't bubble here.
      const pt = toSourcePx(e.nativeEvent, svgRef.current, source);
      dragRef.current = { handle: 'create', createCenter: pt };
      (e.target as SVGElement).setPointerCapture(e.pointerId);
    },
    [interactive, source],
  );

  const onSvgPointerMove = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      const d = dragRef.current;
      if (!d || !svgRef.current) return;
      const pt = toSourcePx(e.nativeEvent, svgRef.current, source);
      if (d.handle === 'create' && d.createCenter) {
        const g = diskFromDrag(d.createCenter, pt);
        if (g.radiusPx < 1) return; // guard zero-radius flicker
        // Pre-fill minor axis from the catalog b/a; seed deproject for
        // round-ish galaxies only (inclined disks deproject poorly).
        onDiskChange({
          ...g,
          ...(catalogAxisRatio !== undefined ? { axisRatio: catalogAxisRatio } : {}),
          deproject: (catalogAxisRatio ?? 1) >= DEPROJECT_MIN_AXIS_RATIO,
        });
      }
    },
    [source, catalogAxisRatio, onDiskChange],
  );

  const onSvgPointerUp = useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragRef.current) {
      (e.target as SVGElement).releasePointerCapture(e.pointerId);
      dragRef.current = null;
    }
  }, []);

  // ── Per-handle drag factory ──────────────────────────────────────────────

  const startHandleDrag = useCallback(
    (handle: DiskHandle) => (e: ReactPointerEvent<SVGCircleElement>) => {
      if (!interactive || !disk) return;
      e.stopPropagation(); // don't trigger bg create
      dragRef.current = { handle };
      (e.target as SVGElement).setPointerCapture(e.pointerId);
    },
    [interactive, disk],
  );

  const onHandlePointerMove = useCallback(
    (e: ReactPointerEvent<SVGCircleElement>) => {
      const d = dragRef.current;
      if (!d || d.handle === 'create' || !disk || !svgRef.current) return;
      const pt = toSourcePx(e.nativeEvent, svgRef.current, source);
      switch (d.handle) {
        case 'center':
          onDiskChange({ ...disk, centerPx: pt });
          break;
        case 'edge':
          onDiskChange(dragMajorHandle(disk, pt));
          break;
        case 'minor':
          onDiskChange({ ...disk, axisRatio: axisRatioFromMinorDrag(disk, pt) });
          break;
      }
    },
    [disk, source, onDiskChange],
  );

  const onHandlePointerUp = useCallback((e: ReactPointerEvent<SVGCircleElement>) => {
    if (dragRef.current) {
      (e.target as SVGElement).releasePointerCapture(e.pointerId);
      dragRef.current = null;
    }
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────

  const edgePt = disk ? majorAxisHandle(disk) : undefined;
  // Effective axis ratio: user override > catalog > round (1).  The minor
  // handle position and the ellipse ry both reflect this resolved value so
  // the visual is always consistent with what the pipeline will use.
  const effectiveAxisRatio = disk ? (disk.axisRatio ?? catalogAxisRatio ?? 1) : 1;
  const minorPt = disk ? minorAxisHandle(disk, effectiveAxisRatio) : undefined;
  const ellipseTransform = disk
    ? `rotate(${disk.paDeg}, ${disk.centerPx[0]}, ${disk.centerPx[1]})`
    : undefined;
  // Screen-constant handle radius expressed in source-px user units.
  const handleRadiusSrc = HANDLE_RADIUS_SCREEN / scale;

  // Deproject crop preview: the to-be-cropped rectangle, shown only while the
  // disk is being deprojected (deprojectAspect supplied) and the overlay is
  // interactive.  Geometry comes from the pure helper (centre + extents,
  // pre-rotation); the SVG transform below carries the PA rotation so the DOM
  // owns the only rotation, matching the ellipse's rotate(paDeg, cx, cy) idiom.
  const previewRect =
    interactive && disk && deprojectAspect !== undefined
      ? deprojectPreviewRect(disk, deprojectAspect, margin ?? DEFAULT_DISK_MARGIN)
      : undefined;
  const previewTransform = disk
    ? `rotate(${disk.paDeg}, ${disk.centerPx[0]}, ${disk.centerPx[1]})`
    : undefined;

  return (
    <svg
      ref={svgRef}
      className={styles.root}
      viewBox={`0 0 ${source.width} ${source.height}`}
      // preserveAspectRatio default (xMidYMid meet) — see module comment.
      style={{ pointerEvents: interactive ? 'auto' : 'none' }}
      onPointerDown={onSvgPointerDown}
      onPointerMove={onSvgPointerMove}
      onPointerUp={onSvgPointerUp}
    >
      {previewRect && (
        // Darken everything outside the crop preview via a mask hole, then
        // outline the kept region.  The mask is a full-canvas white rect (keep)
        // with a black rotated rect (hole = the crop), so the semi-transparent
        // black overlay only paints the surrounding sky.  pointer-events:none so
        // disk-creation drags on the background still reach the SVG.
        <g style={{ pointerEvents: 'none' }}>
          <mask id="curator-deproject-crop-mask">
            <rect x={0} y={0} width={source.width} height={source.height} fill="white" />
            <rect
              x={previewRect.x}
              y={previewRect.y}
              width={previewRect.width}
              height={previewRect.height}
              transform={previewTransform}
              fill="black"
            />
          </mask>
          <rect
            x={0}
            y={0}
            width={source.width}
            height={source.height}
            fill="var(--surface-scrim)"
            mask="url(#curator-deproject-crop-mask)"
          />
          <rect
            data-testid="crop-preview-rect"
            vectorEffect="non-scaling-stroke"
            x={previewRect.x}
            y={previewRect.y}
            width={previewRect.width}
            height={previewRect.height}
            transform={previewTransform}
            fill="none"
          />
        </g>
      )}

      {disk && edgePt && minorPt && (
        <g style={{ pointerEvents: 'none' }}>
          {/* Major-axis line: centre → edge handle */}
          <line
            className={styles.axis}
            vectorEffect="non-scaling-stroke"
            x1={disk.centerPx[0]}
            y1={disk.centerPx[1]}
            x2={edgePt[0]}
            y2={edgePt[1]}
          />
          {/* Ellipse outline: rx = major, ry = minor, rotated by paDeg */}
          <ellipse
            className={styles.ellipse}
            vectorEffect="non-scaling-stroke"
            cx={disk.centerPx[0]}
            cy={disk.centerPx[1]}
            rx={disk.radiusPx}
            ry={disk.radiusPx * effectiveAxisRatio}
            transform={ellipseTransform}
          />
        </g>
      )}

      {/* Draggable handles — pointer-events:all so they receive events even
          when the parent g has pointer-events:none. */}
      {disk && (
        <>
          {/* Center handle */}
          <circle
            className={styles.handle}
            data-handle="center"
            data-testid="disk-handle-center"
            cx={disk.centerPx[0]}
            cy={disk.centerPx[1]}
            r={handleRadiusSrc}
            vectorEffect="non-scaling-stroke"
            style={{ pointerEvents: interactive ? 'all' : 'none', cursor: 'move' }}
            onPointerDown={startHandleDrag('center')}
            onPointerMove={onHandlePointerMove}
            onPointerUp={onHandlePointerUp}
          />
          {/* Edge (major-axis) handle */}
          {edgePt && (
            <circle
              className={styles.handle}
              data-handle="edge"
              data-testid="disk-handle-edge"
              cx={edgePt[0]}
              cy={edgePt[1]}
              r={handleRadiusSrc}
              vectorEffect="non-scaling-stroke"
              style={{ pointerEvents: interactive ? 'all' : 'none', cursor: 'crosshair' }}
              onPointerDown={startHandleDrag('edge')}
              onPointerMove={onHandlePointerMove}
              onPointerUp={onHandlePointerUp}
            />
          )}
          {/* Minor-axis handle */}
          {minorPt && (
            <circle
              className={styles.handle}
              data-handle="minor"
              data-testid="disk-handle-minor"
              cx={minorPt[0]}
              cy={minorPt[1]}
              r={handleRadiusSrc}
              vectorEffect="non-scaling-stroke"
              style={{ pointerEvents: interactive ? 'all' : 'none', cursor: 'ns-resize' }}
              onPointerDown={startHandleDrag('minor')}
              onPointerMove={onHandlePointerMove}
              onPointerUp={onHandlePointerUp}
            />
          )}
        </>
      )}
    </svg>
  );
}

export default DiskOverlay;
