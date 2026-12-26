import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { LocalBubbleDef } from './LocalBubbleDef';

/**
 * The Local Bubble cavity-wall shell, an additive Fresnel `drawIndexed` over the baked mesh. It
 * draws with `drawLocalBubble` and takes its mesh through `uploadLocalBubbleMesh` /
 * `clearLocalBubbleMesh`. No depth: the NEAR0 hdr target carries none, and neither wall of the
 * shell should occlude the other.
 */
export type LocalBubbleRenderer = Renderer<LocalBubbleDef>;
