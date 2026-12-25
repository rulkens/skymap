import type { TraceMark } from '../../../@types/galaxyStructure/TraceMark';

/** One panel's mapping between the trace's disc plane (polar) and its own pixels. */
export type PanelFrame = {
  readonly width: number;
  readonly height: number;
  /** Horizontal period when angle runs across the panel; null otherwise. */
  readonly wrap: number | null;
  readonly toPanel: (angle: number, radius: number) => readonly [number, number];
  /** `near` picks the turn of the returned angle. */
  readonly fromPanel: (x: number, y: number, near: number) => TraceMark;
};
