import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { ConstellationDef } from './ConstellationDef';

/**
 * The 88 stick figures as instanced thick lines (one quad per segment; WebGPU line-list is
 * 1 px wide by spec). It draws with `drawConstellations` and takes the artifact through
 * `uploadConstellations` / `clearConstellations`. Whether data is loaded is the asset slot's
 * fact, not the renderer's.
 */
export type ConstellationRenderer = Renderer<ConstellationDef>;
