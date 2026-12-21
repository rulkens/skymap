import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { IsmMapDef } from './IsmMapDef';

/** The ISM map chain, made once; the stage rows dispatch it and the readback jobs copy out of it. */
export type IsmMapRenderer = Renderer<IsmMapDef>;
