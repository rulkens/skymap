import type { Action } from '@reduxjs/toolkit';
import type { DustTuningState } from './DustTuningState';

/** A select that says where it reads and what it writes; `V` is erased by `dustSelectRow`. */
export type DustSelectRow<V extends string = string> = {
  label: string;
  title: string;
  options: readonly V[];
  labels?: Readonly<Record<V, string>>;
  read: (state: DustTuningState) => V;
  write: (value: V) => Action;
};
