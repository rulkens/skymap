import type { Materialized } from '../../../../@types/rendering/resources/Materialized';
import type { StarSourceRecord } from './StarSourceRecord';

/** One committed catalog's GPU objects. Its CPU half is the `StarSurveyEntry` of the same id. */
export type StarSourceGpu = Materialized<StarSourceRecord>;
