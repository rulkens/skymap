import type { ModelStep } from '../model/ModelStep';

/** The collapsible groups inside a panel section: the app's bloom in Passes, with its reset, and
 * the Model section's steps, each with its switch. */
export type ParamGroup = 'Bloom' | ModelStep;
