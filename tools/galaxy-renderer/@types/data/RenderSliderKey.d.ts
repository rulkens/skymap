import type { RenderSettings } from '../engine/RenderSettings';

/** The `render.*` knobs a workbench slider can drive: the numeric ones. */
export type RenderSliderKey = {
  [K in keyof RenderSettings]: RenderSettings[K] extends number ? K : never;
}[keyof RenderSettings];
