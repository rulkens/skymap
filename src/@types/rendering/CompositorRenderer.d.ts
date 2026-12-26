import type { CompositorDef } from './CompositorDef';
import type { Renderer } from './Renderer';

/**
 * Merges one offscreen texture into a target: HDR to the swap chain through the tone map
 * (blend 'replace'), a foreground layer OVER the HDR buffer, a face copy. Drawn by
 * `drawComposite`. One renderer per (blend, dst format, film) variant, so a variant compiles
 * only the frame its step first runs, and each owns its uniform buffer (a shared one would let
 * a later draw's `writeBuffer` land before an earlier draw reads it at submit).
 */
export type CompositorRenderer = Renderer<CompositorDef>;
