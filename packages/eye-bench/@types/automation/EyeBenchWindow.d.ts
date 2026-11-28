import type { SkymapHook } from '../../../../src/@types/automation/SkymapHook';

/** The slice of the app's automation hook `npm run shot` needs, installed by the bench. */
export type EyeBenchWindow = Window & {
  __skymap?: Pick<SkymapHook, 'ready' | 'nextFrame' | 'settled' | 'unsettled' | 'projectRoot'>;
};
