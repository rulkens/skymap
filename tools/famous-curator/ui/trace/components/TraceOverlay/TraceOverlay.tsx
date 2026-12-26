import { memo, useMemo, type ReactNode } from 'react';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { GalaxyOutline } from '../../../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceMark } from '../../../../../@types/galaxyStructure/TraceMark';
import type { ProposedShape } from '../../../../@types/discFinder/ProposedShape';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import type { TraceDragTarget } from '../../../../@types/trace/TraceDragTarget';
import type { TraceSelectionState } from '../../../../@types/trace/TraceSelectionState';
import type { TraceViewSettings } from '../../../../@types/trace/TraceViewSettings';
import type { createCursorStore } from '../../utils/createCursorStore';
import TraceCursor from '../TraceCursor/TraceCursor';
import { sampleCurve } from '../../../../../../src/utils/galaxy/structure/curves/nodes/sampleCurve';
import { curveFromPoints } from '../../utils/curveFromPoints';
import TraceCurveShape from '../TraceCurveShape/TraceCurveShape';
import { centreParts } from '../../../../../../src/utils/galaxy/structure/centreParts';
import TraceEllipseShape from '../TraceEllipseShape/TraceEllipseShape';
import TraceNodeHandles from '../TraceNodeHandles/TraceNodeHandles';
import TraceProposalShape from '../TraceProposalShape/TraceProposalShape';
import TraceTurns from '../TraceTurns/TraceTurns';

export type TraceOverlayProps = {
  readonly frame: PanelFrame;
  readonly px: number;
  readonly view: TraceViewSettings;
  readonly curves: readonly GalaxyArmCurve[];
  readonly ghosts: readonly GalaxyArmCurve[];
  readonly centre: readonly GalaxyOutline[];
  readonly proposed: readonly ProposedShape[];
  readonly cursor: ReturnType<typeof createCursorStore>;
  readonly selection: TraceSelectionState;
  readonly onHover: (curve: number | null) => void;
  readonly onPick: (curve: number, e: React.PointerEvent<SVGElement>) => void;
  readonly onGrab: (target: TraceDragTarget, e: React.PointerEvent<SVGElement>) => void;
};

const ignore = (): void => {};

function TraceOverlay(props: TraceOverlayProps): ReactNode {
  const { frame, px, view, selection } = props;
  const disc = useMemo(
    () =>
      'M' +
      Array.from({ length: 145 }, (_, i) =>
        frame.toPanel((i / 144) * 2 * Math.PI, 1).join(' '),
      ).join('L'),
    [frame],
  );
  return (
    <>
      {view.disc && (
        <path
          d={disc}
          fill="none"
          stroke="var(--structure-edge)"
          strokeDasharray="8 6"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      )}
      <TraceTurns wrap={frame.wrap}>
        {props.proposed.map((shape) => (
          <TraceProposalShape key={shape.which} {...shape} frame={frame} px={px} />
        ))}
        {view.ellipses &&
          props.centre.map((ellipse, i) => (
            <TraceEllipseShape
              key={i}
              index={i}
              kind={centreParts(props.centre).bar === ellipse ? 'bar' : 'bulge'}
              ellipse={ellipse}
              frame={frame}
              px={px}
              selected={selection.ellipse === i}
              onGrab={props.onGrab}
            />
          ))}
      </TraceTurns>
      {view.curves &&
        props.ghosts.map((curve, i) => (
          <TraceCurveShape
            key={`ghost-${i}`}
            curve={curve}
            parent={undefined}
            frame={frame}
            number={i}
            state="ghost"
            band={false}
            onHover={ignore}
            onPick={ignore}
          />
        ))}
      {view.curves &&
        props.curves.map((curve, i) => (
          <TraceCurveShape
            key={i}
            curve={curve}
            parent={props.curves.find((c) => c.id === curve.parent)}
            frame={frame}
            number={i}
            state={selection.curve === i ? 'selected' : selection.hover === i ? 'hover' : 'plain'}
            band={view.bands || selection.scrolled === i}
            onHover={props.onHover}
            onPick={props.onPick}
          />
        ))}
      {selection.curve !== null && props.curves[selection.curve] && (
        <TraceNodeHandles
          curve={props.curves[selection.curve]!}
          index={selection.curve}
          node={selection.node}
          frame={frame}
          px={px}
          onGrab={props.onGrab}
        />
      )}
      {selection.draft && selection.draft.length > 0 && (
        <g pointerEvents="none">
          <path
            d={`M${sampleCurve(curveFromPoints(selection.draft, 'draft').nodes)
              .map((n) => frame.toPanel(n.angle, n.radius).join(' '))
              .join('L')}`}
            fill="none"
            stroke="var(--structure-line)"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
          {selection.draft.map((m, i) => {
            const [x, y] = frame.toPanel(m.angle, m.radius);
            return <circle key={i} cx={x} cy={y} r={4 * px} fill="var(--structure-line)" />;
          })}
        </g>
      )}
      <TraceCursor store={props.cursor} frame={frame} px={px} />
    </>
  );
}

export default memo(TraceOverlay);
