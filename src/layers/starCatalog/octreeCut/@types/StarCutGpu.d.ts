import type { Materialized } from '../../../../@types/rendering/resources/Materialized';
import type { StarCutRecord } from './StarCutRecord';

/** One cut's GPU buffers, as `resourcesFor` hands them. */
export type StarCutGpu = Materialized<StarCutRecord>;
