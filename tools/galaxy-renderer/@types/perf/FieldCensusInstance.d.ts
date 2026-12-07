import type { FieldCensusBound } from './FieldCensusBound';

/** One instance under one view: today's `splatNdc` branch, texels rasterised today (`now`), texels passing the cut as the shader tests it (`passLine`) and on the forward ray per cut (`passFwd`). */
export type FieldCensusInstance = {
  cls: 'behind' | 'angular' | 'nearfade' | 'floor' | 'empty' | 'fullscreen' | 'quad';
  now: number;
  passLine: number;
  passFwd: number[];
  bounds: FieldCensusBound[];
  sigmaPx: number;
  peak: number;
  lum: number;
  dead: boolean;
};
