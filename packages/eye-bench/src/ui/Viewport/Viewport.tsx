/**
 * Viewport — owns the <canvas>, its input and the rAF frame loop. The loop reads the parameter
 * values from the store each frame and draws with the GPU objects the load saga leaves in
 * `resources`; the canvas never waits on React. Gestures are the MCPM workbench's (left orbits,
 * right or middle pans, wheel and pinch zoom) and reach paramsSlice as raw deltas to clamp. The
 * pass measurements go back to the store at most every MEASURE_PUSH_INTERVAL_MS.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { EyeDrawFlags } from '../../../../../src/layers/eye/globe/@types/subLayers/EyeDrawFlags';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import type { EyeBenchStore } from '../../../@types/store/EyeBenchStore';
import { attachOrbitControls } from '../../../../../tools/utils/input/attachOrbitControls';
import { createInputAggregator } from '../../../../../tools/utils/input/createInputAggregator';
import { FRAME_SMOOTHING, MEASURE_PUSH_INTERVAL_MS } from '../../data/eyeBench.constants';
import { applyInputSteps } from '../../input/applyInputSteps';
import { cutPlaneOf } from '../../params/utils/cutPlaneOf';
import { muscleLookOf } from '../../params/utils/muscleLookOf';
import { poseOf } from '../../params/utils/poseOf';
import { subLayerFlagsOf } from '../../params/utils/subLayerFlagsOf';
import { drawEyeFrame } from '../../render/drawEyeFrame';
import { viewportMounted } from '../../state/load/viewportMounted';
import { setMeasured } from '../../state/params/paramsSlice';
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
    const detach = attachOrbitControls(canvas, (event) => aggregator.push(event));
    store.dispatch(viewportMounted());

    let raf = 0;
    let lastPushMs = -Infinity;
    let lastFrameMs = Number.NaN;
    let frameMs: number | null = null;
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      applyInputSteps(aggregator.drain(), store.dispatch);
      if (!Number.isNaN(lastFrameMs)) {
        const dt = now - lastFrameMs;
        frameMs = frameMs === null ? dt : frameMs + (dt - frameMs) * FRAME_SMOOTHING;
      }
      lastFrameMs = now;
      if (!resources.gpu) return;
      const { values } = store.getState().params;
      resources.gpu.renderer.setLight(
        resources.environment,
        ((values.envRotationDeg as number) * Math.PI) / 180,
      );
      const times = drawEyeFrame(
        resources.gpu,
        canvas,
        poseOf(values),
        values.pupilRadiusMm as number,
        {
          ...subLayerFlagsOf(values),
          clipPlane: cutPlaneOf(values),
          cutEdge: values.cutEdge as EyeDrawFlags['cutEdge'],
          refraction: values.refraction === true,
          muscleLook: muscleLookOf(values),
        },
        values.labels === true,
        values.exposureEv as number,
        now,
        resources.panel,
      );
      if (now - lastPushMs >= MEASURE_PUSH_INTERVAL_MS) {
        lastPushMs = now;
        store.dispatch(
          setMeasured({
            eyePassMs: times.eyeAverage,
            eyePassNowMs: times.eyeLast,
            presentPassMs: times.presentAverage,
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
