import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { EarthDef } from './EarthDef';

/**
 * The true-scale textured Earth: a value of specs and resources, nothing else. It draws
 * with `drawEarth` and takes maps through `setBodyMap` / `setBodyPlaceholderMap` /
 * `clearBodyMap` on `resources.maps`.
 */
export type EarthRenderer = Renderer<EarthDef>;
