import type { GalaxyMorphology } from '../../../@types/matcher/GalaxyMorphology';
import { TYPE_CLASSES, TYPE_UNSURE_SHARE } from './discFinder.constants';

/** Probabilities in `TYPE_CLASSES` order; a close elliptical-lenticular call is left open. */
export function decideType(probabilities: readonly number[]): {
  type: GalaxyMorphology;
  confidence: number;
} {
  const top = probabilities.indexOf(Math.max(...probabilities));
  const [elliptical = 0, lenticular = 0] = probabilities;
  const smooth = elliptical + lenticular;
  if (top < 2 && Math.min(elliptical, lenticular) > TYPE_UNSURE_SHARE * smooth)
    return { type: 'unsure', confidence: smooth };
  return { type: TYPE_CLASSES[top]!, confidence: probabilities[top]! };
}
