import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { BlackHoleLensingDef } from './BlackHoleLensingDef';

/**
 * The black-hole lens pass: a fullscreen triangle classifying each ray as captured (black),
 * escaping (a LUT-deflected sample of the sky cubemap) or crossing the accretion annulus,
 * composited premultiplied-OVER into the depthless `hdr` target. Draws with
 * `drawBlackHoleLensing`; `resources.lut` is the CPU table its texture was built from, so the
 * pass reads the impact-parameter range without re-deriving it.
 */
export type BlackHoleLensingRenderer = Renderer<BlackHoleLensingDef>;
