import type { EyeGeometry } from '../geometry/EyeGeometry';
import type { EyeGpuMesh } from '../EyeGpuMesh';
import type { EyeMeshPart } from '../geometry/EyeMeshPart';
import type { EyeRetinaMaterial } from '../EyeRetinaMaterial';

/** What `createEyeRenderer` hands each sub-layer's factory. The renderer binds group 0 (the eye
 * uniforms, maps and light, shaders/eye/io.wesl) before any sub-layer draws, so a draw only sets
 * its pipelines and buffers. */
export type EyeSubLayerContext = {
  readonly device: GPUDevice;
  readonly geometry: EyeGeometry;
  /** The retina maps' decode and projection, for the retina's pipeline `override`s. */
  readonly retinaMaterial: EyeRetinaMaterial;
  /** An opaque pipeline over the shared vertex stage and bind group layout; `constants` fills the
   * fragment's `override`s; `cullMode` 'none' draws both faces (default 'back'). */
  readonly pipeline: (
    label: string,
    fragmentCode: string,
    constants?: Record<string, number>,
    cullMode?: GPUCullMode,
  ) => GPURenderPipeline;
  /** Uploads a part; the sub-layer destroys its buffers. */
  readonly uploadMesh: (label: string, part: EyeMeshPart) => EyeGpuMesh;
};
