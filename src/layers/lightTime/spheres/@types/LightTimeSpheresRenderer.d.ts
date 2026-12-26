import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { LightTimeSpheresDef } from './LightTimeSpheresDef';

/** One screen-rect draw of the Earth-centred light-time spheres, each intersected analytically per pixel. Draws with `drawLightTimeSpheres`. */
export type LightTimeSpheresRenderer = Renderer<LightTimeSpheresDef>;
