import type { PipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/PipelineSpec';

/**
 * LegacyRenderer: the class-like renderer shape (methods, `destroy()`, `pipelineSpecs` array) that
 * `Renderer` (a plain `{ label, device, specs, resources }` value) replaces. Every renderer not
 * yet converted still has this shape; the executor reads it through a temporary adapter
 * (`ready`). Phase 3 of the renderers-as-data work deletes this type.
 */
export type LegacyRenderer = {
  /** Human-readable identifier (e.g. `'galaxyPointRenderer'`). */
  readonly label: string;
  /** Built once at create (a getter when the set follows the renderer's own reconciled state). */
  readonly pipelineSpecs: readonly PipelineSpec[];
  /** Release every GPU resource this renderer owns. */
  destroy(): void;
};
