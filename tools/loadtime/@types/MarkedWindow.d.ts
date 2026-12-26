import type { CosmoMapWindow } from '../../../src/@types/automation/CosmoMapWindow';
import type { LoadMilestones } from './LoadMilestones';

/** The page's `window` once measureLoad's init script has run. */
export type MarkedWindow = CosmoMapWindow & { __loadMarks: LoadMilestones };
