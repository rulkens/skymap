import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { InputStep } from '../../../../shared/src/@types/camera/input/InputStep';
import type { Vec2 } from '../../../../shared/src/@types/math/Vec2';
import type { FlightLeg } from '../../../@types/camera/FlightLeg';
import type { ViewTarget } from '../../../@types/camera/ViewTarget';
import type { DragPayload } from '../../../@types/input/DragPayload';
import type { ParamId } from '../../../@types/params/ParamId';
import type { ParamGroup } from '../../../@types/params/ParamGroup';
import type { ParamValues } from '../../../@types/params/ParamValues';
import type { SliderParam } from '../../../@types/params/SliderParam';
import type { ValueParam } from '../../../@types/params/ValueParam';
import type { ParamsSlice } from '../../../@types/state/ParamsSlice';
import { DEFAULT_FOCUS_MOVES } from '../../../../../src/data/camera/focusMoveDefaults';
import { orbitDragDelta } from '../../../../../tools/utils/camera/orbitDragDelta';
import { steppedSitePose } from '../../camera/arms/site/utils/steppedSitePose';
import { arrivalLegs } from '../../camera/utils/arrivalLegs';
import { bandStepped } from '../../camera/utils/bandStepped';
import { departureLegs } from '../../camera/utils/departureLegs';
import { FLIGHT_MS_PER_LENGTH } from '../../camera/data/flightMsPerLength.constant';
import { bodyFixedOfBenchPose } from '../../camera/utils/bodyFixedOfBenchPose';
import { flightCameraAt } from '../../camera/utils/flightCameraAt';
import { legLength } from '../../camera/utils/legLength';
import { siteFrameOf } from '../../camera/utils/siteFrameOf';
import { zoomedBenchPose } from '../../camera/utils/zoomedBenchPose';
import { BENCH_FOV_Y_DEG, ORBIT_RAD_PER_PX, PAN_PER_DIST_PX } from '../../data/eyeBench.constants';
import { EYE_PARAMS } from '../../params/data/eyeParams.constant';
import { cameraOf } from '../../params/utils/cameraOf';
import { clampParamValue } from '../../params/utils/clampParamValue';
import { defaultParamValues } from '../../params/utils/defaultParamValues';
import { hexColourOf } from '../../params/utils/hexColourOf';
import { paramOf } from '../../params/utils/paramOf';
import { poseOf } from '../../params/utils/poseOf';
import { putCamera } from '../../params/utils/putCamera';
import { sitesOf } from '../../params/utils/sitesOf';
import { modelPartOf } from '../../model/utils/modelPartOf';

const DEG = Math.PI / 180;
const FOV_Y_RAD = BENCH_FOV_Y_DEG * DEG;

/** Writes a number into a row, clamped (or wrapped) to its range. */
function put(values: ParamValues, id: ParamId, value: number): void {
  values[id] = clampParamValue(paramOf(id) as SliderParam | ValueParam, value);
}

/** A gesture on the site arm's turntable, as the app steps it; false when the body arm holds the
 * camera and the gesture is the body orbit's. */
function steppedSite(values: ParamValues, input: InputStep, viewportPx: Vec2): boolean {
  const camera = cameraOf(values);
  if (camera.arm !== 'site') return false;
  const site = siteFrameOf(camera.pose.siteId);
  const pose = steppedSitePose(camera.pose, input, site, viewportPx, FOV_Y_RAD);
  putCamera(values, { arm: 'site', pose });
  return true;
}

/** Hands the camera to the arm the band test picks (the app's engage / release each frame). */
function settleBand(state: ParamsSlice): void {
  const camera = cameraOf(state.values);
  const settled = bandStepped(camera, sitesOf(state.values));
  if (settled !== camera) putCamera(state.values, settled);
}

/** One move over all the legs, its time by their length within the app's bounds on a focus move. */
function startFlight(state: ParamsSlice, legs: readonly FlightLeg[]): void {
  const legLengths = legs.map(legLength);
  const total = legLengths.reduce((sum, length) => sum + length, 0);
  const { minMs, maxMs } = DEFAULT_FOCUS_MOVES.geodesic;
  const durationMs = Math.min(maxMs, Math.max(minMs, total * FLIGHT_MS_PER_LENGTH));
  state.flight = total === 0 ? null : { legs, legLengths, durationMs, elapsedMs: 0 };
}

const initialState: ParamsSlice = { values: defaultParamValues(), flight: null };

/**
 * paramsSlice — every value of the parameter table, keyed by id (`EYE_PARAMS`); its seed is the
 * table's defaults or a link's, and every write is clamped by the row's range. Gestures arrive as
 * raw pixel deltas or zoom factors and go to the arm that holds the camera: the body arm's orbit
 * round the eye, or the site arm's turntable round its site. After each, the band test
 * hands the camera over. A focus move is advanced by the frame loop; any gesture drops it.
 */
export const paramsSlice = createSlice({
  name: 'params',
  initialState,
  reducers: {
    /** A control's edit: a slider, a toggle, a choice (one of its options) or a colour (hex). */
    setParam: (state, action: PayloadAction<{ id: ParamId; value: number | boolean | string }>) => {
      const { id, value } = action.payload;
      const param = paramOf(id);
      if (param.kind === 'toggle' && typeof value === 'boolean') state.values[id] = value;
      else if (param.kind === 'choice' && param.options.some((option) => option.value === value)) {
        // Another scene counts in another unit round another centre: it opens on the default view.
        if (id === 'scene' && value !== state.values.scene) {
          state.flight = null;
          putCamera(state.values, { arm: 'body', pose: poseOf(defaultParamValues()) });
        }
        state.values[id] = value;
      } else if (param.kind === 'slider' && typeof value === 'number') put(state.values, id, value);
      else if (param.kind === 'colour' && typeof value === 'string') {
        state.values[id] = hexColourOf(value) ?? state.values[id];
      }
    },
    /** The frame loop's pass measurements; an id it does not measure is ignored. */
    setMeasured: (state, action: PayloadAction<Partial<Record<ParamId, number | null>>>) => {
      for (const [id, value] of Object.entries(action.payload)) {
        const param = paramOf(id as ParamId);
        if (param.kind === 'value' && param.section === 'Passes') {
          state.values[id as ParamId] = value ?? null;
        }
      }
    },
    // Left button: the eye turns with the pointer, as on a turntable. The drag is read in the
    // unrolled picture, so under a roll the eye still follows the pointer.
    orbitBy: (state, action: PayloadAction<DragPayload>) => {
      const { dxPx, dyPx, viewportPx } = action.payload;
      state.flight = null;
      const drag: InputStep = { kind: 'drag', mode: 'orbit', startPx: [0, 0], endPx: [dxPx, dyPx] };
      if (!steppedSite(state.values, drag, viewportPx)) {
        const roll = (state.values.rollDeg as number) * DEG;
        const [c, s] = [Math.cos(roll), Math.sin(roll)];
        const { dYaw, dPitch } = orbitDragDelta(
          dxPx * c + dyPx * s,
          dyPx * c - dxPx * s,
          ORBIT_RAD_PER_PX,
        );
        put(state.values, 'yawDeg', (state.values.yawDeg as number) - dYaw / DEG);
        put(state.values, 'pitchDeg', (state.values.pitchDeg as number) + dPitch / DEG);
      }
      settleBand(state);
    },
    // Right or middle button: the target slides along the camera's right and up axes, at the
    // MCPM workbench's rate, so the world follows the pointer. On the turntable the pivot slides
    // across the site's ground where its row allows a pan; elsewhere every drag orbits, as in the app.
    panBy: (state, action: PayloadAction<DragPayload>) => {
      const { dxPx, dyPx, viewportPx } = action.payload;
      state.flight = null;
      const drag: InputStep = { kind: 'drag', mode: 'pan', startPx: [0, 0], endPx: [dxPx, dyPx] };
      if (!steppedSite(state.values, drag, viewportPx)) {
        const pose = poseOf(state.values);
        const b = bodyFixedOfBenchPose(pose).basisLocal;
        const k = pose.distMm * PAN_PER_DIST_PX;
        (['targetXMm', 'targetYMm', 'targetZMm'] as const).forEach((id, i) =>
          put(state.values, id, pose.panMm[i]! + (b[3 + i]! * dyPx - b[i]! * dxPx) * k),
        );
      }
      settleBand(state);
    },
    // Wheel or pinch: the aggregator's factor, exponential in travel. On the body arm a view
    // aimed at a site heads into it (`zoomedBenchPose`).
    zoomBy: (state, action: PayloadAction<number>) => {
      state.flight = null;
      const zoom: InputStep = {
        kind: 'zoom',
        factor: action.payload,
        duringGesture: false,
        cursorPx: null,
      };
      if (!steppedSite(state.values, zoom, [1, 1])) {
        const home = poseOf(defaultParamValues());
        const pose = zoomedBenchPose(
          poseOf(state.values),
          action.payload,
          sitesOf(state.values),
          home,
        );
        putCamera(state.values, { arm: 'body', pose });
      }
      settleBand(state);
    },
    resetCamera: (state) => {
      state.flight = null;
      putCamera(state.values, { arm: 'body', pose: poseOf(defaultParamValues()) });
    },
    /** Flies to the eye or a site, as the app's double-tap: the Fovea or Ganglion cell button, or a
     * double-click on the fovea (in), or elsewhere on the eye (back out to the whole eye). A part's
     * site shows that part and every row above it, which it needs drawn to take the camera at the end. */
    flewTo: (state, action: PayloadAction<ViewTarget>) => {
      const camera = cameraOf(state.values);
      if (action.payload === 'eye') {
        startFlight(state, departureLegs(camera, poseOf(defaultParamValues()), FOV_Y_RAD));
        return;
      }
      const site = siteFrameOf(action.payload);
      for (let at = site.part; at !== undefined; at = modelPartOf(at).parent as typeof at) {
        state.values[at] = true;
      }
      startFlight(state, arrivalLegs(camera, site, FOV_Y_RAD));
    },
    /** The frame loop's tick; at the end the band test takes the camera over. */
    flightStepped: (state, action: PayloadAction<number>) => {
      if (state.flight === null) return;
      const elapsedMs = state.flight.elapsedMs + action.payload;
      putCamera(state.values, flightCameraAt(state.flight, elapsedMs));
      if (elapsedMs < state.flight.durationMs) {
        state.flight = { ...state.flight, elapsedMs };
        return;
      }
      state.flight = null;
      settleBand(state);
    },
    /** Every row of a panel group back to its default. */
    resetGroup: (state, action: PayloadAction<ParamGroup>) => {
      const defaults = defaultParamValues();
      for (const param of EYE_PARAMS) {
        if ('group' in param && param.group === action.payload) {
          state.values[param.id] = defaults[param.id];
        }
      }
    },
  },
});

export const {
  setParam,
  setMeasured,
  orbitBy,
  panBy,
  zoomBy,
  resetCamera,
  flewTo,
  flightStepped,
  resetGroup,
} = paramsSlice.actions;
