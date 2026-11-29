/**
 * Viewport — owns the <canvas>, its input and the rAF frame loop. The loop reads the parameter
 * values from the store each frame and draws with the GPU objects the load saga leaves in
 * `resources`; the canvas never waits on React. Gestures are the MCPM workbench's (left orbits,
 * right or middle pans, wheel and pinch zoom) and reach paramsSlice as raw deltas to clamp; a
 * double-click focuses what it hits and starts the focus move the loop advances, as it advances
 * the cut's move (`cutMoveStepped`). The pass measurements go back to the store at most every
 * MEASURE_PUSH_INTERVAL_MS.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { Vec2 } from '../../../../shared/src/@types/math/Vec2';
import type { InsetsPx } from '../../../../../src/@types/layout/InsetsPx';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import type { EyeBenchGpu } from '../../../@types/render/EyeBenchGpu';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import type { PassTimes } from '../../../@types/render/PassTimes';
import type { EyeBenchStore } from '../../../@types/store/EyeBenchStore';
import { coverShiftNdc } from '../../../../../src/services/engine/camera/lens/utils/coverShiftNdc';
import { easedShiftNdc } from '../../../../../src/services/engine/camera/lens/utils/easedShiftNdc';
import { attachOrbitControls } from '../../../../../tools/utils/input/attachOrbitControls';
import { createInputAggregator } from '../../../../../tools/utils/input/createInputAggregator';
import { FRAME_SMOOTHING, MEASURE_PUSH_INTERVAL_MS } from '../../data/eyeBench.constants';
import { applyInputSteps } from '../../input/applyInputSteps';
import { cutPoseOf } from '../../params/utils/cutPoseOf';
import { clipPlaneOf } from '../../cut/utils/clipPlaneOf';
import { cutMoveStepped } from '../../cut/utils/cutMoveStepped';
import { settledCutMove } from '../../cut/utils/settledCutMove';
import { shownCutPose } from '../../cut/utils/shownCutPose';
import { muscleLookOf } from '../../params/utils/muscleLookOf';
import { bodyFixedOf } from '../../camera/utils/bodyFixedOf';
import { eyeViewOf } from '../../camera/utils/eyeViewOf';
import { cameraOf } from '../../params/utils/cameraOf';
import { subLayerFlagsOf } from '../../params/utils/subLayerFlagsOf';
import { bloomOf } from '../../params/utils/bloomOf';
import { drawCellFrame } from '../../render/drawCellFrame';
import { drawEyeFrame } from '../../render/drawEyeFrame';
import { cellFlagsOf } from '../../params/utils/cellFlagsOf';
import { shownCellAsset } from '../../params/utils/shownCellAsset';
import { sceneFrameOf } from '../../params/utils/sceneFrameOf';
import { sitesOf } from '../../params/utils/sitesOf';
import { siteNearCapMm } from '../../camera/utils/siteNearCapMm';
import { CELL_ASSETS } from '../../../../../src/layers/retinalCells/chain/data/cellAssets.constant';
import { viewportMounted } from '../../state/load/viewportMounted';
import { flewTo, flightStepped, setMeasured } from '../../state/params/paramsSlice';
import { scaleChanged } from '../../state/scale/scaleSlice';
import { doubleClickTargetOf } from '../../utils/pick/doubleClickTargetOf';
import { sightShellRadii } from '../../utils/pick/sightShellRadii';
import { rayThroughPx } from '../../utils/pick/rayThroughPx';
import { scaleInfoOf } from '../../utils/scale/scaleInfoOf';
import styles from './Viewport.module.css';

export type ViewportProps = {
  readonly store: EyeBenchStore;
  readonly resources: EyeBenchResources;
};

function Viewport({ store, resources }: ViewportProps): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    resources.canvas = canvas;
    // The workbench's recognizer and aggregator: gestures queue in DOM handlers and are applied
    // once per frame below, so the camera has one writer.
    const aggregator = createInputAggregator();
    // The cut as drawn: it eases to the Cut rows' plane, and the draw, the labels and the pick all
    // take this one plane, so they agree mid-move. It starts on the link's cut, not moving in.
    const initial = store.getState().params.values;
    let cutMove = settledCutMove(cutPoseOf(initial));
    let clipPlane = clipPlaneOf(shownCutPose(cutMove), sceneFrameOf(initial).centre);
    // The app's lens shift, as drawn: it eases to the centre of what the panel leaves uncovered,
    // and the draw, the labels and the pick take this one value. The first frame starts on it.
    let shiftNdc: Vec2 | null = null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // A double-click flies to the fovea when it lands on it, else back to the whole eye.
    const onDoubleClick = (xCss: number, yCss: number): void => {
      const { values } = store.getState().params;
      if (!resources.gpu || shiftNdc === null || values.scene !== 'eye') return;
      const box = canvas.getBoundingClientRect();
      const pupilRadiusMm = values.pupilRadiusMm as number;
      const aspect = box.width / box.height;
      const view = eyeViewOf(bodyFixedOf(cameraOf(values)), pupilRadiusMm, aspect, shiftNdc);
      const target = doubleClickTargetOf(
        rayThroughPx(view, xCss - box.left, yCss - box.top, box.width, box.height),
        {
          shellRadiiMm: sightShellRadii(resources.gpu.geometry.sclera),
          pupilZMm: resources.gpu.geometry.irisMargin.centreZMm,
          pupilRadiusMm,
          clipPlane,
        },
      );
      if (target !== null) store.dispatch(flewTo(target));
    };
    const detach = attachOrbitControls(canvas, (event) => aggregator.push(event), {
      onDoubleClick,
    });
    store.dispatch(viewportMounted());

    // The eye scene's draw: the eye renderer under the chosen light, the cell chain in it while
    // Cells is on, the labels over it.
    const drawEye = (
      gpu: EyeBenchGpu,
      camera: BenchCamera,
      shift: Readonly<Vec2>,
      cover: InsetsPx,
      now: number,
    ): PassTimes => {
      const { values } = store.getState().params;
      gpu.renderer.setLight(
        resources.environment,
        ((values.envRotationDeg as number) * Math.PI) / 180,
      );
      const chain = resources.cells.chain;
      return drawEyeFrame(
        gpu,
        canvas,
        bodyFixedOf(camera),
        siteNearCapMm(camera, sitesOf(values)),
        values.pupilRadiusMm as number,
        shift,
        cover,
        {
          ...subLayerFlagsOf(values),
          clipPlane,
          cutEdge: values.cutEdge as EyeDrawFlags['cutEdge'],
          refraction: values.refraction === true,
          irisReliefShadows: values.irisReliefShadows === true,
          endFadeMm: values.muscleEndFadeMm as number,
          muscleLook: muscleLookOf(values),
        },
        shownCellAsset(values) === 'chain' && chain !== null
          ? { renderer: chain, flags: cellFlagsOf(values, CELL_ASSETS.chain.parts, clipPlane) }
          : null,
        values.labels === true,
        values.exposureEv as number,
        bloomOf(values),
        now,
      );
    };

    let raf = 0;
    let lastPushMs = -Infinity;
    let lastFrameMs = Number.NaN;
    let frameMs: number | null = null;
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      applyInputSteps(aggregator.drain(), store.dispatch, [
        canvas.clientWidth,
        canvas.clientHeight,
      ]);
      const dt = Number.isNaN(lastFrameMs) ? 0 : now - lastFrameMs;
      if (!Number.isNaN(lastFrameMs)) {
        frameMs = frameMs === null ? dt : frameMs + (dt - frameMs) * FRAME_SMOOTHING;
        if (store.getState().params.flight !== null) store.dispatch(flightStepped(dt));
      }
      lastFrameMs = now;
      const { values } = store.getState().params;
      const scene = sceneFrameOf(values);
      cutMove = cutMoveStepped(cutMove, cutPoseOf(values), dt, !reducedMotion.matches);
      clipPlane = clipPlaneOf(shownCutPose(cutMove), scene.centre);
      const { cover } = store.getState();
      const shiftTarget = coverShiftNdc(cover, [canvas.clientWidth, canvas.clientHeight]);
      shiftNdc =
        shiftNdc === null || reducedMotion.matches
          ? shiftTarget
          : easedShiftNdc(shiftNdc, shiftTarget, dt);
      if (!resources.gpu) return;
      const camera = cameraOf(values);
      store.dispatch(
        scaleChanged(
          scaleInfoOf(camera, canvas.clientWidth, canvas.clientHeight, scene.metresPerUnit),
        ),
      );
      const envRotationRad = ((values.envRotationDeg as number) * Math.PI) / 180;
      const { cell, chain } = resources.cells;
      cell?.setLight(resources.environment, envRotationRad);
      chain?.setLight(resources.environment, envRotationRad);
      const times =
        values.scene === 'cell'
          ? drawCellFrame(
              resources.gpu,
              cell,
              canvas,
              bodyFixedOf(camera),
              shiftNdc,
              cover,
              cellFlagsOf(values, CELL_ASSETS.cell.parts, clipPlane),
              values.labels === true,
              values.exposureEv as number,
              bloomOf(values),
              now,
            )
          : drawEye(resources.gpu, camera, shiftNdc, cover, now);
      if (now - lastPushMs >= MEASURE_PUSH_INTERVAL_MS) {
        lastPushMs = now;
        store.dispatch(
          setMeasured({
            eyePassMs: times.eyeAverage,
            eyePassNowMs: times.eyeLast,
            presentPassMs: times.presentAverage,
            bloomPassMs: times.bloomAverage,
            frameMs,
            fps: frameMs === null ? null : 1000 / frameMs,
            renderWidthPx: canvas.width,
            renderHeightPx: canvas.height,
          }),
        );
      }
      for (const resolve of resources.frameWaiters.splice(0)) resolve();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      detach();
      aggregator.destroy();
    };
  }, [store, resources]);

  return <canvas ref={canvasRef} className={styles.canvas} aria-label="Eye" />;
}

export default Viewport;
