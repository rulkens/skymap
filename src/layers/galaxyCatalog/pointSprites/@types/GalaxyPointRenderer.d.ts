import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { GalaxyPointDef } from './GalaxyPointDef';

/** Instanced billboard point sprites, one `draw(3, N)` per visible catalog; draws with `drawGalaxyPoints`, catalogs come and go through `uploadGalaxyCatalog` / `unloadGalaxyCatalog`. */
export type GalaxyPointRenderer = Renderer<GalaxyPointDef>;
