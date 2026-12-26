import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { Label3DDef } from './Label3DDef';

/**
 * The shared world-geometry text renderer: any number of labels, each with its own arc
 * placement, font and repeat count. It takes labels through `uploadLabels3D` and draws with `drawLabels3D`.
 */
export type Label3DRenderer = Renderer<Label3DDef>;
