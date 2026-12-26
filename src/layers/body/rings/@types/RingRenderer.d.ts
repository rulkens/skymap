import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { RingDef } from './RingDef';

/**
 * The translucent planetary ring (Saturn's): a two-sided annulus in the host's equatorial plane,
 * textured by a radial alpha strip, with the planet's shadow cast on it analytically. One
 * ring-agnostic unit disc serves every ring; `RingUniforms` carries the hole, the shadow rescale
 * and the `composeBodyMvp` frame. The strip (`resources.maps`, kind `ring`) is an Nx1
 * `texture_2d` (WebKit rejects `texture_1d`), set by `setBodyRingMap`. Draws with `drawRing`.
 */
export type RingRenderer = Renderer<RingDef>;
