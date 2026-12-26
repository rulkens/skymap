import { EASE } from '../../../../../src/services/engine/animation/ease';
import type { Ease } from '../../../../../src/@types/animation/Ease';
import type { PickOption } from '../@types/PickOption';

/** The Ease pick's options: every ease the engine has, by its own name. */
export const EASE_OPTIONS: readonly PickOption[] = (Object.keys(EASE) as Ease[]).map((value) => ({
  value,
  text: value,
}));
