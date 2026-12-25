import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { GalaxyCurveNode } from '../../../../../../src/@types/galaxy/GalaxyCurveNode';
import type { TraceMark } from '../../../../../@types/galaxyStructure/TraceMark';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import { useTraceGhost } from '../../hooks/useTraceGhost';
import { createWheelGesture } from '../../../../../../src/utils/input/createWheelGesture';
import { wheelWidthFactor } from '../../../../../../src/utils/input/wheelWidthFactor';
import styles from './TracePanel.module.css';

export type TracePanelProps = {
  readonly name: 'sky' | 'polar';
  readonly title: string;
  /** The pane's own button, over its top right corner. */
  readonly button: ReactNode;
  readonly frame: PanelFrame;
  readonly photoUrl: string | null;
  readonly dustUrl: string | null;
  readonly dustOpacity: number;
  readonly wipe: number;
  /** What shows before any zoom: the frame's bounds of interest. */
  readonly home: { x: number; y: number; width: number; height: number };
  /** Changes when the content does, to drop the zoom. */
  readonly resetKey: string;
  readonly children: (px: number) => ReactNode;
  readonly onPoint: (at: TraceMark) => void;
  readonly onClickAt: (at: TraceMark) => void;
  readonly onRelease: () => void;
  /** Draws the picture alone. */
  readonly hidden: boolean;
  /** The selected line, when a press on it would add a point. */
  readonly line: readonly GalaxyCurveNode[] | null;
  readonly onInsert: (at: number) => void;
  /** A wheel step over a point of the selected curve. */
  readonly onWidthScroll: (curve: number, node: number, factor: number) => void;
  readonly onWidthScrollEnd: () => void;
};

function TracePanel(props: TracePanelProps): ReactNode {
  const { frame } = props;
  const svg = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState<{ cx: number; cy: number; w: number } | null>(null);
  const [clientSize, setClientSize] = useState({ w: 1, h: 1 });
  const pan = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  useEffect(() => {
    setBox(null);
  }, [props.resetKey]);
  useEffect(() => {
    const node = svg.current!;
    const observer = new ResizeObserver(() =>
      setClientSize({ w: node.clientWidth, h: node.clientHeight }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // The viewBox takes the panel's shape, so a zoomed panel is used to its edges.
  const aspect = clientSize.h / clientSize.w;
  const { home } = props;
  const rest = {
    cx: home.x + home.width / 2,
    cy: home.y + home.height / 2,
    w: Math.max(home.width, home.height / aspect),
  };
  const restRef = useRef(rest);
  restRef.current = rest;
  const view = box ?? rest;
  const h = view.w * aspect;
  const px = view.w / clientSize.w;

  const toFrame = (clientX: number, clientY: number): { x: number; y: number } =>
    new DOMPoint(clientX, clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());

  const { onWidthScroll, onWidthScrollEnd } = props;
  useEffect(() => {
    const node = svg.current!;
    const gesture = createWheelGesture<{ curve: number; node: number }>(onWidthScrollEnd);
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const point = (e.target as Element).closest<SVGElement>('[data-point]');
      const under = point
        ? { curve: Number(point.dataset.curveIndex), node: Number(point.dataset.point) }
        : null;
      const held = gesture.step(e.ctrlKey, under);
      if (held) {
        onWidthScroll(held.curve, held.node, wheelWidthFactor(e.deltaY, e.deltaMode));
        return;
      }
      const at = toFrame(e.clientX, e.clientY);
      setBox((old) => {
        const from = old ?? restRef.current;
        const w = Math.min(restRef.current.w * 1.5, from.w * Math.exp(e.deltaY * 0.0015));
        const k = w / from.w;
        return { cx: at.x + (from.cx - at.x) * k, cy: at.y + (from.cy - at.y) * k, w };
      });
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      node.removeEventListener('wheel', onWheel);
      gesture.stop();
    };
  }, [onWidthScroll, onWidthScrollEnd]);

  const ghost = useTraceGhost(props.line, frame, px);

  const pointAt = (e: React.PointerEvent): TraceMark => {
    const at = toFrame(e.clientX, e.clientY);
    return frame.fromPanel(at.x, at.y, Math.PI);
  };

  return (
    <section className={styles.root} data-panel={props.name}>
      <h2 className={styles.title}>{props.title}</h2>
      {props.button}
      <svg
        ref={svg}
        className={styles.canvas}
        viewBox={`${view.cx - view.w / 2} ${view.cy - h / 2} ${view.w} ${h}`}
        style={{ '--px': `${px}px` } as CSSProperties}
        onPointerDownCapture={(e) => {
          if (e.button !== 0) return;
          const at = toFrame(e.clientX, e.clientY);
          const hit = ghost.track(at.x, at.y, e.target);
          if (hit === null) return;
          // Neither a pick of what lies under it nor a pan.
          e.stopPropagation();
          ghost.hide();
          props.onInsert(hit);
        }}
        onPointerLeave={ghost.hide}
        onPointerDown={(e) => {
          // Only the main button pans, places a draft point or picks.
          if (e.button !== 0) return;
          pan.current = { x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          props.onPoint(pointAt(e));
          if (e.buttons & 1) ghost.hide();
          else {
            const at = toFrame(e.clientX, e.clientY);
            ghost.track(at.x, at.y, e.target);
          }
          const from = pan.current;
          if (!from || !(e.buttons & 1)) return;
          if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) return;
          setBox({
            cx: view.cx - (e.clientX - from.x) * px,
            cy: view.cy - (e.clientY - from.y) * px,
            w: view.w,
          });
          pan.current = { x: e.clientX, y: e.clientY, moved: true };
        }}
        onPointerUp={(e) => {
          if (pan.current && !pan.current.moved) props.onClickAt(pointAt(e));
          pan.current = null;
          props.onRelease();
        }}
      >
        <clipPath id={`wipe-${props.name}`}>
          <rect
            x={frame.width * props.wipe}
            y={0}
            width={frame.width * (1 - props.wipe)}
            height={frame.height}
          />
        </clipPath>
        {props.photoUrl && (
          <image
            href={props.photoUrl}
            width={frame.width}
            height={frame.height}
            preserveAspectRatio="none"
          />
        )}
        {props.dustUrl && (
          <image
            href={props.dustUrl}
            width={frame.width}
            height={frame.height}
            preserveAspectRatio="none"
            opacity={props.dustOpacity}
            clipPath={`url(#wipe-${props.name})`}
          />
        )}
        {props.wipe > 0 && props.dustUrl && (
          <line
            x1={frame.width * props.wipe}
            x2={frame.width * props.wipe}
            y1={0}
            y2={frame.height}
            stroke="var(--structure-line)"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {!props.hidden && props.children(px)}
        <circle
          ref={ghost.circle}
          className={styles.ghost}
          data-ghost
          r={5 * px}
          visibility="hidden"
        />
      </svg>
      {props.hidden && <p className={styles.note}>Drawing hidden</p>}
    </section>
  );
}

export default TracePanel;
