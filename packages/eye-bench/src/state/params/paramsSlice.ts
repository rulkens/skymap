import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ParamId } from '../../../@types/params/ParamId';
import type { ParamGroup } from '../../../@types/params/ParamGroup';
import type { ParamValues } from '../../../@types/params/ParamValues';
import type { SliderParam } from '../../../@types/params/SliderParam';
import type { ValueParam } from '../../../@types/params/ValueParam';
import { orbitDragDelta } from '../../../../../tools/utils/camera/orbitDragDelta';
import { ORBIT_RAD_PER_PX, PAN_PER_DIST_PX } from '../../data/eyeBench.constants';
import { EYE_PARAMS } from '../../params/data/eyeParams.constant';
import { clampParamValue } from '../../params/utils/clampParamValue';
import { defaultParamValues } from '../../params/utils/defaultParamValues';
import { paramOf } from '../../params/utils/paramOf';

const DEG = Math.PI / 180;
const CAMERA_IDS = ['yawDeg', 'pitchDeg', 'distMm', 'targetXMm', 'targetYMm', 'targetZMm'] as const;

/** Writes a number into a row, clamped (or wrapped) to its range. */
function put(values: ParamValues, id: ParamId, value: number): void {
  values[id] = clampParamValue(paramOf(id) as SliderParam | ValueParam, value);
}

/**
 * paramsSlice — every value of the parameter table, keyed by id (`EYE_PARAMS`); its seed is the
 * table's defaults or a link's, and every write is clamped by the row's range. Gestures arrive as
 * raw pixel deltas or zoom factors, and the camera maths lives here so each write is clamped once.
 */
export const paramsSlice = createSlice({
  name: 'params',
  initialState: { values: defaultParamValues() },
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
    orbitBy: (state, action: PayloadAction<{ dxPx: number; dyPx: number }>) => {
      const { dYaw, dPitch } = orbitDragDelta(
        action.payload.dxPx,
        action.payload.dyPx,
        ORBIT_RAD_PER_PX,
      );
      put(state.values, 'yawDeg', (state.values.yawDeg as number) - dYaw / DEG);
      put(state.values, 'pitchDeg', (state.values.pitchDeg as number) + dPitch / DEG);
    },
    // Right or middle button: the target slides along the camera's right and up axes, at the
    // MCPM workbench's rate, so the world follows the pointer.
    panBy: (state, action: PayloadAction<{ dxPx: number; dyPx: number }>) => {
      const { dxPx, dyPx } = action.payload;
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
    },
    // Wheel or pinch: the aggregator's factor, exponential in travel.
    zoomBy: (state, action: PayloadAction<number>) => {
      put(state.values, 'distMm', (state.values.distMm as number) * action.payload);
    },
    resetCamera: (state) => {
      const defaults = defaultParamValues();
      for (const id of CAMERA_IDS) state.values[id] = defaults[id];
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

export const { setParam, setMeasured, orbitBy, panBy, zoomBy, resetCamera, resetGroup } =
  paramsSlice.actions;
