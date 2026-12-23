import { useEffect, useMemo, useState } from 'react';
import type { ProposedShape } from '../../../@types/discFinder/ProposedShape';
import type { TraceMark } from '../../../../@types/galaxyStructure/TraceMark';
import type { TraceTool } from '../../../@types/trace/TraceTool';
import type { GalaxyArmCurve } from '../../../../../src/@types/galaxy/GalaxyArmCurve';
import { CuratorShell } from '../../components/CuratorShell';
import { GalaxyList } from '../../components/GalaxyList';
import { useDiscProposal } from '../../discFinder/hooks/useDiscProposal';
import { proposedShapes } from '../../discFinder/utils/proposedShapes';
import { useHeld } from '../hooks/useHeld';
import { useTraceDocument } from '../hooks/useTraceDocument';
import { useStableCallback } from '../hooks/useStableCallback';
import { useTraceDrag } from '../hooks/useTraceDrag';
import { useTraceKeys } from '../hooks/useTraceKeys';
import { useTraceList } from '../hooks/useTraceList';
import { useTraceSave } from '../hooks/useTraceSave';
import { useTraceSelection } from '../hooks/useTraceSelection';
import { useTraceSubject } from '../hooks/useTraceSubject';
import { runTraceKey } from '../utils/runTraceKey';
import { useViewSettings } from '../hooks/useViewSettings';
import { meanWidth } from '../utils/meanWidth';
import { TraceArmList } from './TraceArmList';
import { TraceDiscEditor } from './TraceDiscEditor';
import { TraceDiscSection } from './TraceDiscSection';
import { TracePanels } from './TracePanels';
import { TraceSelected } from './TraceSelected';
import { centreParts } from '../../../../../src/layers/milkyWay/document/utils/centreParts';
import { normaliseOutline } from '../../../../../src/layers/milkyWay/document/utils/normaliseOutline';
import { TraceStatusBar } from './TraceStatusBar';
import { TraceToolStrip } from './TraceToolStrip';
import { TraceViewSection } from './TraceViewSection';

const NO_CURVES: readonly GalaxyArmCurve[] = [];
const NO_SHAPES: readonly ProposedShape[] = [];

/**
 * The trace view: two synchronised panels over one galaxy's structure, corrected with the tools or
 * their keys. During a drag only the image renders: the list and the panels around it read settled
 * values.
 */
export function TraceApp() {
  const saving = useTraceSave();
  const list = useTraceList(saving.flush);
  const { loaded, error } = useTraceSubject(list.activeId);
  const sheet = useTraceDocument(loaded, saving.save, list.setStatus);
  const { subject, images, doc, disc, settled, traceCurves, centre, edit, endStroke } = sheet;
  const inStroke = sheet.stroke !== null;
  const [view, setView] = useViewSettings();
  const [zoomReset, setZoomReset] = useState(0);
  const [discOpen, setDiscOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { selection, select, pick, hover, setHover } = useTraceSelection(
    subject,
    edit,
    traceCurves,
  );
  const pointer = useTraceDrag({ edit, endStroke, select, traceCurves, centre });
  useEffect(() => {
    setDiscOpen(false);
    setHidden(false);
  }, [subject]);
  // A galaxy without a disc opens on the drawing, and leaves it only by its button.
  useEffect(() => {
    if (sheet.drawable && !disc) setDiscOpen(true);
  }, [sheet.drawable, disc]);

  // Dust maps are already face-on columns; only a photo has a disc to find.
  const photo = subject?.kind === 'famous' ? images : null;
  const proposal = useDiscProposal(photo?.photoUrl, photo?.width);
  const proposed = useMemo(
    () =>
      proposal.state.status === 'done' && disc
        ? proposedShapes(proposal.state.finding, disc, settled.alignment)
        : NO_SHAPES,
    [proposal.state, disc, settled.alignment],
  );

  const curves = doc.arms ?? traceCurves;
  const settledCurves = settled.arms ?? traceCurves;
  const drawing = discOpen || !disc;

  const session = {
    doc,
    curves,
    traceCurves,
    traced: subject?.trace ?? null,
    centre,
    selection,
    hidden,
    canHide: images !== null && !drawing,
    toggleHidden: (): void => {
      // A drag in hand ends before its handle goes.
      pointer.release();
      setHidden((was) => !was);
    },
    view,
    cursor: pointer.cursorNow,
    edit,
    // What was undone has to be seen.
    undo: (): void => {
      setHidden(false);
      sheet.undo();
    },
    redo: (): void => {
      setHidden(false);
      sheet.redo();
    },
    select,
    setView,
    step: list.step,
    resetZoom: () => setZoomReset((n) => n + 1),
    toggleDiscEditor: () => {
      if (sheet.drawable && disc) setDiscOpen((open) => !open);
    },
  };
  useTraceKeys(session);
  // A button does what its key does.
  const press = useStableCallback((key: string): void => void runTraceKey(key, session));
  const tool: TraceTool = selection.draft ? 'draw' : (selection.pending ?? 'select');
  const chooseTool = useStableCallback((next: TraceTool): void => {
    select({ draft: null, pending: null });
    if (next === 'draw') press('a');
    else if (next === 'join') press('o');
  });
  const clickAt = useStableCallback((at: TraceMark): void => {
    if (selection.draft && !hidden) select({ draft: [...selection.draft, at] });
  });

  const openSubject = useStableCallback(list.open);
  const changeView = useStableCallback(setView);
  const togglePolar = useStableCallback(() => setView({ polar: !view.polar }));
  const pickCurve = useStableCallback(pick);
  const undo = useStableCallback(session.undo);
  const redo = useStableCallback(session.redo);
  const toggleHidden = useStableCallback(() => press('Tab'));
  const scrollWidth = useStableCallback((curve: number, node: number, factor: number): void => {
    // A scroll begun before Tab is still on its point.
    if (!hidden) pointer.scrollWidth(curve, node, factor);
  });
  const finishEdit = useStableCallback(endStroke);
  const toggleDone = useStableCallback(() =>
    edit((d) => ({ ...d, done: d.done ? undefined : true })),
  );
  const finishDraft = useStableCallback(() => press('Enter'));
  const setWidth = useStableCallback((width: number): void => {
    const index = selection.curve;
    if (index === null || hidden) return;
    edit((d) => {
      const all = d.arms ?? traceCurves;
      const k = width / meanWidth(all[index]!);
      const scaled = (c: GalaxyArmCurve) => ({
        ...c,
        nodes: c.nodes.map((n) => ({ ...n, width: n.width * k })),
      });
      return { ...d, arms: all.map((c, i) => (i === index ? scaled(c) : c)) };
    }, 'width');
  });
  const find = useStableCallback(proposal.find);
  const dismiss = useStableCallback(proposal.dismiss);
  const applyShape = useStableCallback((shape: ProposedShape) => {
    if (shape.which === 'disc') return;
    const { a, b, angle } = shape.ellipse;
    // The finder proposes a bar: it takes the bar's place and leaves the bulge.
    const { bulge } = centreParts(centre);
    const bar = normaliseOutline({ a, b, angle });
    edit((d) => ({ ...d, centre: bulge ? [bulge, bar] : [bar] }));
  });
  const applyDisc = useStableCallback(() => {
    if (proposal.state.status !== 'done') return;
    sheet.moveDisc({ drawnDisc: proposal.state.finding.disc }, 'disc');
    endStroke();
  });
  const drawDisc = useStableCallback(() => setDiscOpen(true));
  const align = useStableCallback((alignment: typeof doc.alignment) =>
    sheet.moveDisc({ alignment }, 'align'),
  );

  const subjects = useHeld(list.subjects, inStroke);
  const galaxies = useMemo(
    () =>
      subjects.map((s) => ({
        ...s,
        names: [s.name.replace(' (full disc)', '')],
        group: s.id.startsWith('full-') ? 'Full disc' : s.kind === 'dust' ? 'Dust maps' : 'Photos',
      })),
    [subjects],
  );
  const canUndo = useHeld(sheet.canUndo, inStroke);
  const canRedo = useHeld(sheet.canRedo, inStroke);
  const held = selection.curve === null ? undefined : settledCurves[selection.curve];
  // The width slider's own stroke is the one the panel follows.
  const widthOf = sheet.stroke === 'width' ? curves[selection.curve ?? -1] : held;
  const aligns = subject?.kind === 'famous' && (subject.dust || subject.trace);

  return (
    <CuratorShell
      trace
      mainClassName="curator-trace"
      list={
        <GalaxyList
          galaxies={galaxies}
          activeId={list.activeId ?? undefined}
          onSelect={openSubject}
        />
      }
      panel={
        <>
          <TraceStatusBar
            save={saving.state}
            error={saving.error}
            done={settled.done ?? false}
            savable={disc !== null}
            tool={tool}
            onDone={toggleDone}
            onFinish={finishDraft}
          />
          <TraceSelected
            kind={held?.kind ?? null}
            parent={held?.parent ? settledCurves.findIndex((c) => c.id === held.parent) + 1 : null}
            width={widthOf ? meanWidth(widthOf) : null}
            points={held?.nodes.length ?? null}
            outline={
              selection.ellipse === null || !centre[selection.ellipse]
                ? null
                : centreParts(centre).bar === centre[selection.ellipse]
                  ? 'bar'
                  : 'bulge'
            }
            onKey={press}
            onWidth={setWidth}
            onWidthEnd={finishEdit}
          />
          <TraceArmList
            curves={settledCurves}
            selected={selection.curve}
            hover={hover}
            onSelect={pickCurve}
            onHover={setHover}
          />
          <TraceViewSection
            view={view}
            hidden={hidden}
            onToggleHidden={toggleHidden}
            hasDust={!!images?.dust}
            hasTrace={traceCurves.length > 0}
            onView={changeView}
          />
          <TraceDiscSection
            proposal={photo ? proposal.state : null}
            shapes={proposed}
            drawable={sheet.drawable}
            alignment={aligns ? doc.alignment : null}
            onFind={find}
            onDismiss={dismiss}
            onUse={applyShape}
            onUseDisc={applyDisc}
            onDraw={drawDisc}
            onAlignment={align}
            onAlignmentEnd={finishEdit}
          />
        </>
      }
    >
      <TraceToolStrip
        active={tool}
        ready={images !== null && !drawing && !hidden}
        hasCurve={held !== undefined}
        hasNode={held !== undefined && selection.node !== null}
        canJoin={held !== undefined && settledCurves.length > 1}
        canDelete={held !== undefined || selection.ellipse !== null || !!selection.draft}
        canUndo={canUndo}
        canRedo={canRedo}
        onTool={chooseTool}
        onKey={press}
        onUndo={undo}
        onRedo={redo}
      />
      <div className="curator-panels">
        {!images ? (
          <p className="curator-loading">{error ?? 'Loading…'}</p>
        ) : drawing ? (
          <TraceDiscEditor
            images={images}
            disc={disc}
            catalogAxisRatio={subject?.photo.catalogAxisRatio}
            onChange={(drawnDisc) => sheet.moveDisc({ drawnDisc }, 'disc')}
            onDone={() => setDiscOpen(false)}
          />
        ) : (
          <TracePanels
            images={images}
            disc={disc}
            alignment={doc.alignment}
            view={view}
            curves={curves}
            ghosts={view.auto && doc.arms ? traceCurves : NO_CURVES}
            centre={centre}
            proposed={proposed}
            cursor={pointer.cursor}
            selection={selection}
            hover={hover}
            scrolled={pointer.scrolled}
            onWidthScroll={scrollWidth}
            hidden={hidden}
            onWidthScrollEnd={pointer.endScroll}
            resetKey={`${list.activeId}-${zoomReset}`}
            onTogglePolar={togglePolar}
            onHover={setHover}
            onPick={pick}
            onGrab={pointer.grab}
            onPoint={pointer.point}
            onClickAt={clickAt}
            onRelease={pointer.release}
            onInsert={pointer.insert}
          />
        )}
      </div>
    </CuratorShell>
  );
}
