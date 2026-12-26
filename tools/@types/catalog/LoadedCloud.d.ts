import type { GalaxyCatalog } from '../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { GalaxyCatalogId } from '../../../src/layers/galaxyCatalog/@types/GalaxyCatalogId';

export type LoadedCloud = { cloud: GalaxyCatalog; source: GalaxyCatalogId; angular: Float32Array };
