import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { FilamentDef } from './FilamentDef';

/**
 * The cosmic-web filament skeleton as instanced thick lines (one quad per segment; native line
 * topology is 1 px wide). It draws with `drawFilaments` and takes its cloud through
 * `uploadFilaments` / `clearFilaments`; with no cloud committed (the `.bin` is optional) the
 * segment buffer is empty and the draw is a no-op.
 */
export type FilamentRenderer = Renderer<FilamentDef>;
