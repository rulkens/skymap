import type { FamousBitmapSource } from './FamousBitmapSource';
import type { SurveyBitmapSource } from './SurveyBitmapSource';

export type FetchGalaxyBitmapInput = {
  ra: number;
  dec: number;
  /** Optional AbortSignal to cancel an in-flight fetch. */
  signal?: AbortSignal;
} & (FamousBitmapSource | SurveyBitmapSource);
