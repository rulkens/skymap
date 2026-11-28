import type { EyeGeometry } from '../geometry/EyeGeometry';
import type { EyeGpuMesh } from '../EyeGpuMesh';
import type { EyeMeshPart } from '../geometry/EyeMeshPart';

/** What `createEyeRenderer` hands each sub-layer's factory. The renderer binds group 0 (the eye
 * uniforms, maps and light, shaders/eye/io.wesl) before any sub-layer draws, so a draw only sets
 * its pipelines and buffers. */
export type EyeSubLayerContext = {
  readonly device: GPUDevice;
  readonly geometry: EyeGeometry;
  /** An opaque pipeline over the shared vertex stage and bind group layout; `constants` fills the
   * fragment's `override`s. */
  readonly pipeline: (
    label: string,
    fragmentCode: string,
    constants?: Record<string, number>,
  ) => GPURenderPipeline;
  /** Uploads a part; the sub-layer destroys its buffers. */
  readonly uploadMesh: (label: string, part: EyeMeshPart) => EyeGpuMesh;
};
