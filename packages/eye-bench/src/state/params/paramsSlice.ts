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
import { flightCameraAt } from '../../camera/utils/flightCameraAt';
import { legMoves } from '../../camera/utils/legMoves';
import { siteFrameOf } from '../../camera/utils/siteFrameOf';
import { BENCH_FOV_Y_DEG, ORBIT_RAD_PER_PX, PAN_PER_DIST_PX } from '../../data/eyeBench.constants';
import { EYE_PARAMS } from '../../params/data/eyeParams.constant';
import { cameraOf } from '../../params/utils/cameraOf';
import { clampParamValue } from '../../params/utils/clampParamValue';
import { defaultParamValues } from '../../params/utils/defaultParamValues';
import { paramOf } from '../../params/utils/paramOf';
import { poseOf } from '../../params/utils/poseOf';
import { putCamera } from '../../params/utils/putCamera';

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

/** Hands the camera to the arm the band test picks (the app's engage / release each frame). A
 * release focuses the eye, so the wheel that carried the camera out does not pull it back in. */
function settleBand(state: ParamsSlice): void {
  const camera = cameraOf(state.values);
  const settled = bandStepped(camera, state.focus);
  if (settled === camera) return;
  putCamera(state.values, settled);
  if (settled.arm === 'body') state.focus = 'eye';
}

function startFlight(state: ParamsSlice, legs: readonly FlightLeg[]): void {
  const legMs = legs.map((leg) => (legMoves(leg) ? DEFAULT_FOCUS_MOVES.eased.durationMs : 0));
  state.flight = { legs, legMs, elapsedMs: 0 };
}

const initialState: ParamsSlice = { values: defaultParamValues(), focus: 'eye', flight: null };

/**
 * paramsSlice — every value of the parameter table, keyed by id (`EYE_PARAMS`); its seed is the
 * table's defaults or a link's, and every write is clamped by the row's range. Gestures arrive as
 * raw pixel deltas or zoom factors and go to the arm that holds the camera: the body arm's orbit
 * round the eye, or the site arm's turntable round the focused site. After each, the band test
 * hands the camera over. A focus move is advanced by the frame loop; any gesture drops it.
 */
export const paramsSlice = createSlice({
  name: 'params',
  initialState,
  reducers: {
    /** A control's edit: a slider, a toggle or a choice (one of its options). */
    setParam: (state, action: PayloadAction<{ id: ParamId; value: number | boolean | string }>) => {
      const { id, value } = action.payload;
      const param = paramOf(id);
      if (param.kind === 'toggle' && typeof value === 'boolean') state.values[id] = value;
      else if (param.kind === 'choice' && param.options.some((option) => option.value === value)) {
        state.values[id] = value;
      } else if (param.kind === 'slider' && typeof value === 'number') put(state.values, id, value);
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
    // Left button: the eye turns with the pointer, as on a turntable.
    orbitBy: (state, action: PayloadAction<DragPayload>) => {
      const { dxPx, dyPx, viewportPx } = action.payload;
      state.flight = null;
      const drag: InputStep = { kind: 'drag', mode: 'orbit', startPx: [0, 0], endPx: [dxPx, dyPx] };
      if (!steppedSite(state.values, drag, viewportPx)) {
        const { dYaw, dPitch } = orbitDragDelta(dxPx, dyPx, ORBIT_RAD_PER_PX);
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
        const yaw = (state.values.yawDeg as number) * DEG;
        const pitch = (state.values.pitchDeg as number) * DEG;
        const [cosY, sinY, cosP, sinP] = [
          Math.cos(yaw),
          Math.sin(yaw),
          Math.cos(pitch),
          Math.sin(pitch),
        ];
        const k = (state.values.distMm as number) * PAN_PER_DIST_PX;
        put(
          state.values,
          'targetXMm',
          (state.values.targetXMm as number) + (-cosY * dxPx - sinP * sinY * dyPx) * k,
        );
        put(state.values, 'targetYMm', (state.values.targetYMm as number) + cosP * dyPx * k);
        put(
          state.values,
          'targetZMm',
          (state.values.targetZMm as number) + (sinY * dxPx - sinP * cosY * dyPx) * k,
        );
      }
      settleBand(state);
    },
    // Wheel or pinch: the aggregator's factor, exponential in travel.
    zoomBy: (state, action: PayloadAction<number>) => {
      state.flight = null;
      const zoom: InputStep = {
        kind: 'zoom',
        factor: action.payload,
        duringGesture: false,
        cursorPx: null,
      };
      if (!steppedSite(state.values, zoom, [1, 1])) {
        put(state.values, 'distMm', (state.values.distMm as number) * action.payload);
      }
      settleBand(state);
    },
    resetCamera: (state) => {
      state.focus = 'eye';
      state.flight = null;
      putCamera(state.values, { arm: 'body', pose: poseOf(defaultParamValues()) });
    },
    /** Focuses the eye or a site and flies there, as the app's double-tap: the Fovea button, or a
     * double-click on the fovea (in), or elsewhere on the eye (back out to the whole eye). */
    flewTo: (state, action: PayloadAction<ViewTarget>) => {
      const camera = cameraOf(state.values);
      state.focus = action.payload;
      startFlight(
        state,
        action.payload === 'eye'
          ? departureLegs(camera, poseOf(defaultParamValues()))
          : arrivalLegs(camera, siteFrameOf(action.payload), FOV_Y_RAD),
      );
    },
    /** The frame loop's tick; at the end the band test takes the camera over. */
    flightStepped: (state, action: PayloadAction<number>) => {
      if (state.flight === null) return;
      const elapsedMs = state.flight.elapsedMs + action.payload;
      putCamera(state.values, flightCameraAt(state.flight, elapsedMs));
      if (elapsedMs < state.flight.legMs.reduce((sum, ms) => sum + ms, 0)) {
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
