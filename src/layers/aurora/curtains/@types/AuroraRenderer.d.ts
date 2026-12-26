import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { AuroraDef } from './AuroraDef';

/** The curtain raymarcher; draws with `drawAurora`, and nothing before a band is baked. */
export type AuroraRenderer = Renderer<AuroraDef>;
