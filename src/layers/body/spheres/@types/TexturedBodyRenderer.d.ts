import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { TexturedBodyDef } from './TexturedBodyDef';

/**
 * The shared textured-sphere renderer for every textured body EXCEPT Earth: a value of one
 * pipeline and per-body resources (`texturedBodyResourcesOf`). Draws with `drawTexturedBody`;
 * takes maps through `setBodyMap` / `setBodyPlaceholderMap` / `clearBodyMap` on a body's maps and
 * its ring strip through `setBodyRingMap`. Every map starts as a 1x1 placeholder; the ring
 * binding is a real (transparent) texture on every body so `ringOuterRatio == 0` is the only gate.
 */
export type TexturedBodyRenderer = Renderer<TexturedBodyDef>;
