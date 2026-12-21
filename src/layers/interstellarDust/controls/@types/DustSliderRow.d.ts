import type { Action } from '@reduxjs/toolkit';
import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';
import type { DustTuningState } from './DustTuningState';

/** A slider that says where it reads and what it writes, so the section holds no per-key knowledge. */
export type DustSliderRow = SliderField<string> & {
  read: (state: DustTuningState) => number;
  write: (value: number) => Action;
};
