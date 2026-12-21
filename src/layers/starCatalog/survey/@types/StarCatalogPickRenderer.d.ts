import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { StarCatalogPickDef } from './StarCatalogPickDef';

/**
 * The r32uint pick provider for the survey stars. It owns no pass, texture or readback, and
 * draws the visual renderer's records and cut lists, handed in beside it (`drawStarPick`).
 */
export type StarCatalogPickRenderer = Renderer<StarCatalogPickDef>;
