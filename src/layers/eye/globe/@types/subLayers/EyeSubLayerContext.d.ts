import type { EyeGeometry } from '../geometry/EyeGeometry';
import type { EyeGpuMesh } from '../EyeGpuMesh';
import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';
import type { EyeNerveSheathChart } from '../EyeNerveSheathChart';
import type { EyeRetinaMaterial } from '../EyeRetinaMaterial';
import type { EyeRetinaOctLayers } from '../retinaOct/EyeRetinaOctLayers';
import type { EyeTextureSlot } from '../EyeTextureSlot';
import type { EyePipelineVariant } from './EyePipelineVariant';

/** What `createEyeRenderer` hands each sub-layer's factory. The renderer binds group 0 (the eye
 * uniforms, maps and light, shaders/eye/io.wesl) before any sub-layer draws, so a draw only sets
 * its pipelines and buffers. */
export type EyeSubLayerContext = {
  readonly device: GPUDevice;
  readonly geometry: EyeGeometry;
  /** The retina maps' decode and projection, for the retina's pipeline `override`s. */
  readonly retinaMaterial: EyeRetinaMaterial;
  /** The retina's OCT boundary maps, for the retina layers' mesh. */
  readonly retinaOct: EyeRetinaOctLayers;
  /** The fovea's capillary map, for the retina's and the OCT patch's own groups. */
  readonly foveaDetail: EyeTextureSlot;
  /** The nerve sheath map's chart, for the sheath's pipeline `override`s. */
  readonly nerveSheathChart: EyeNerveSheathChart;
  /** An opaque pipeline over the shared bind group layout and vertex stage (or `ownVertexCode`'s,
   * same buffers and varyings); `constants` fills the fragment's `override`s; `cullMode` 'none'
   * draws both faces (default 'back'); `variant` adds a fibre buffer or blending. */
  readonly pipeline: (
    label: string,
    fragmentCode: string,
    constants?: Record<string, number>,
    cullMode?: GPUCullMode,
    ownVertexCode?: string,
    variant?: EyePipelineVariant,
  ) => GPURenderPipeline;
  /** Uploads a part; the sub-layer destroys its buffers. */
  readonly uploadMesh: (label: string, part: EyeMeshPart) => EyeGpuMesh;
  /** An optional texture of the sub-layer's own (`createEyeTextureSlot`); the slot owns `standIn`. */
  readonly textureSlot: (
    name: string,
    standIn: GPUTexture,
    load: (signal: AbortSignal) => Promise<GPUTexture>,
  ) => EyeTextureSlot;
};
