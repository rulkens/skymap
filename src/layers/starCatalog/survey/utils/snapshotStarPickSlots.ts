import type { StarSurveyLedger } from '../@types/StarSurveyLedger';

/** Freeze which chunk each slot holds as the pick draw sees it: a readback names what was drawn, not what landed since. */
export function snapshotStarPickSlots(surveys: StarSurveyLedger): void {
  for (const entry of surveys.values()) {
    entry.slotChunks.forEach((chunk, slot) => (entry.pickSlotChunks[slot] = chunk));
  }
}
