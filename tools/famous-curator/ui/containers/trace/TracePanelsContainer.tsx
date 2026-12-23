import { useCallback } from 'react';
import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import type { ProposedShape } from '../../../@types/discFinder/ProposedShape';
import type { TraceImages } from '../../../@types/trace/TraceImages';
import { selectCentre } from '../../state/document/selectCentre';
import { selectCurves } from '../../state/document/selectCurves';
import { selectDisc } from '../../state/document/selectDisc';
import { curvePicked, hoverChanged, selectionChanged } from '../../state/selection/selectionSlice';
import { settingsChanged } from '../../state/view/viewSlice';
import { useTraceDispatch, useTraceSelector, useTraceStore } from '../../store/hooks';
import { TracePanels } from '../../trace/components/TracePanels';
import type { createTraceDrag } from '../../trace/utils/createTraceDrag';

const NO_CURVES: readonly GalaxyArmCurve[] = [];

type TracePanelsContainerProps = {
  images: TraceImages;
  drag: ReturnType<typeof createTraceDrag>;
  proposed: readonly ProposedShape[];
};

export function TracePanelsContainer({ images, drag, proposed }: TracePanelsContainerProps) {
  const dispatch = useTraceDispatch();
  const store = useTraceStore();
  // The disc drawing stands in for the panels while there is no disc.
  const disc = useTraceSelector(selectDisc)!;
  const alignment = useTraceSelector((s) => s.document.history.now.alignment);
  const view = useTraceSelector((s) => s.view.settings);
  const hidden = useTraceSelector((s) => s.view.hidden);
  const curves = useTraceSelector(selectCurves);
  const ghosts = useTraceSelector((s) =>
    s.view.settings.auto && s.document.history.now.arms ? s.document.base.traceCurves : NO_CURVES,
  );
  const centre = useTraceSelector(selectCentre);
  const selection = useTraceSelector((s) => s.selection);
  const resetKey = useTraceSelector((s) => `${s.list.activeId}-${s.view.zoomReset}`);

  const scrollWidth = useCallback(
    (curve: number, node: number, factor: number): void => {
      // A scroll begun before Tab is still on its point.
      if (!store.getState().view.hidden) drag.scrollWidth(curve, node, factor);
    },
    [store, drag],
  );
  const clickAt = useCallback(
    (at: TraceMark): void => {
      const { selection, view } = store.getState();
      if (selection.draft && !view.hidden) {
        dispatch(selectionChanged({ draft: [...selection.draft, at] }));
      }
    },
    [store, dispatch],
  );
  const togglePolar = useCallback(
    () => void dispatch(settingsChanged({ polar: !store.getState().view.settings.polar })),
    [store, dispatch],
  );
  const hover = useCallback(
    (curve: number | null) => void dispatch(hoverChanged(curve)),
    [dispatch],
  );
  const pick = useCallback((curve: number) => void dispatch(curvePicked(curve)), [dispatch]);

  return (
    <TracePanels
      images={images}
      disc={disc}
      alignment={alignment}
      view={view}
      curves={curves}
      ghosts={ghosts}
      centre={centre}
      proposed={proposed}
      cursor={drag.cursor}
      selection={selection}
      hover={selection.hover}
      scrolled={selection.scrolled}
      onWidthScroll={scrollWidth}
      hidden={hidden}
      onWidthScrollEnd={drag.endScroll}
      resetKey={resetKey}
      onTogglePolar={togglePolar}
      onHover={hover}
      onPick={pick}
      onGrab={drag.grab}
      onPoint={drag.point}
      onClickAt={clickAt}
      onRelease={drag.release}
      onInsert={drag.insert}
    />
  );
}
