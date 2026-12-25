import { useMemo, type ReactNode } from 'react';
import ChevronLeftIcon from '../../../../../../packages/shared/src/components/icons/ChevronLeftIcon/ChevronLeftIcon';
import CloseIcon from '../../../../../../src/components/icons/CloseIcon/CloseIcon';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { GalaxyOutline } from '../../../../../../src/@types/galaxy/GalaxyOutline';
import type { TraceMark } from '../../../../../@types/galaxyStructure/TraceMark';
import type { ProposedShape } from '../../../../@types/discFinder/ProposedShape';
import type { DiscGeometry } from '../../../../@types/trace/DiscGeometry';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';
import type { DiscAlignment } from '../../../../@types/trace/DiscAlignment';
import type { TraceDragTarget } from '../../../../@types/trace/TraceDragTarget';
import type { TraceImages } from '../../../../@types/trace/TraceImages';
import type { TraceSelectionState } from '../../../../@types/trace/TraceSelectionState';
import type { TraceViewSettings } from '../../../../@types/trace/TraceViewSettings';
import { useStableCallback } from '../../hooks/useStableCallback';
import { useTraceLayers } from '../../hooks/useTraceLayers';
import type { createCursorStore } from '../../utils/createCursorStore';
import { discBounds } from '../../utils/discBounds';
import { faceOnFrame } from '../../utils/faceOnFrame';
import { skyFrame } from '../../utils/skyFrame';
import { unwrappedFrame } from '../../utils/unwrappedFrame';
import TraceOverlay from '../TraceOverlay/TraceOverlay';
import TracePanel from '../TracePanel/TracePanel';
import styles from './TracePanels.module.css';
import { POLAR_HOME } from './data/polarHome.constant';
import { POLAR_HEIGHT } from './data/polarHeight.constant';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type TracePanelsProps = {
  readonly images: TraceImages;
  readonly disc: DiscGeometry;
  readonly alignment: DiscAlignment;
  readonly view: TraceViewSettings;
  readonly curves: readonly GalaxyArmCurve[];
  readonly ghosts: readonly GalaxyArmCurve[];
  readonly centre: readonly GalaxyOutline[];
  readonly proposed: readonly ProposedShape[];
  readonly cursor: ReturnType<typeof createCursorStore>;
  readonly selection: TraceSelectionState;
  readonly hidden: boolean;
  readonly onWidthScroll: (curve: number, node: number, factor: number) => void;
  readonly onWidthScrollEnd: () => void;
  readonly resetKey: string;
  readonly onTogglePolar: () => void;
  readonly onHover: (curve: number | null) => void;
  readonly onPick: (curve: number) => void;
  readonly onGrab: (target: TraceDragTarget, e: React.PointerEvent) => void;
  readonly onPoint: (at: TraceMark) => void;
  readonly onClickAt: (at: TraceMark) => void;
  readonly onRelease: () => void;
  readonly onInsert: (curve: number, at: number) => void;
};

/** The photo (or its face-on view) and, unless switched off, the same galaxy's polar view. */
function TracePanels(props: TracePanelsProps): ReactNode {
  const { images, disc, view, selection } = props;
  const { alignment } = props;
  const left = useMemo(
    () =>
      view.faceOn
        ? faceOnFrame(1000, 1.25)
        : skyFrame(disc, alignment, images.width, images.height),
    [images, disc, alignment, view.faceOn],
  );
  const right = useMemo(() => unwrappedFrame(1000, POLAR_HEIGHT, view.seamDeg), [view.seamDeg]);
  const leftLayers = useTraceLayers(left, images, disc, alignment, view, !view.faceOn);
  const rightLayers = useTraceLayers(
    view.polar ? right : null,
    images,
    disc,
    alignment,
    view,
    false,
  );
  const leftHome = useMemo(() => discBounds(left), [left]);

  const pickCurve = useStableCallback((index: number, e: React.PointerEvent): void => {
    // While drawing, a click on a curve is a point of the new one.
    if (selection.draft) return;
    e.stopPropagation();
    props.onPick(index);
  });

  const held = selection.curve === null ? undefined : props.curves[selection.curve];
  const takesPoints = !props.hidden && view.curves && !selection.draft && !selection.pending;
  const line = takesPoints && held ? held.nodes : null;

  const panel = (
    name: 'sky' | 'polar',
    title: string,
    frame: PanelFrame,
    layers: typeof leftLayers,
    home: typeof leftHome,
    button: ReactNode,
  ) => (
    <TracePanel
      name={name}
      title={title}
      button={button}
      frame={frame}
      home={home}
      photoUrl={layers.photo}
      dustUrl={layers.dust}
      dustOpacity={view.coverage && !view.dust ? 1 : view.dustOpacity}
      wipe={view.wipe}
      resetKey={`${props.resetKey}-${frame.width}`}
      onPoint={props.onPoint}
      onClickAt={props.onClickAt}
      onRelease={props.onRelease}
      line={line}
      hidden={props.hidden}
      onInsert={(at) => props.onInsert(selection.curve!, at)}
      onWidthScroll={props.onWidthScroll}
      onWidthScrollEnd={props.onWidthScrollEnd}
    >
      {(px) => (
        <TraceOverlay
          frame={frame}
          px={px}
          view={view}
          curves={props.curves}
          ghosts={props.ghosts}
          centre={props.centre}
          proposed={props.proposed}
          cursor={props.cursor}
          selection={selection}
          onHover={props.onHover}
          onPick={pickCurve}
          onGrab={props.onGrab}
        />
      )}
    </TracePanel>
  );

  return (
    <>
      {panel(
        'sky',
        view.faceOn ? 'Face-on' : 'Source image',
        left,
        leftLayers,
        leftHome,
        !view.polar && (
          <Button
            className={styles.paneButton}
            title="Show polar view (e)"
            onClick={props.onTogglePolar}
          >
            <ChevronLeftIcon size={14} /> Polar view
          </Button>
        ),
      )}
      {view.polar &&
        panel(
          'polar',
          'Polar view',
          right,
          rightLayers,
          POLAR_HOME,
          <Button
            className={styles.paneButton}
            title="Hide polar view (e)"
            aria-label="Hide polar view"
            onClick={props.onTogglePolar}
          >
            <CloseIcon size={14} />
          </Button>,
        )}
    </>
  );
}

export default TracePanels;
