import spherePickCode from '../../shaders/bodies/spherePick.wesl?static';
import starPointPickCode from '../../shaders/bodies/starPointPick.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/**
 * `SpherePickUniforms` byte size (spherePick.wesl): mat4x4<f32> (64) +
 * vec3<f32> (12) + u32 (4) = 80. The CPU scratch mirrors it:
 * f32[0..15] = mvp, f32[16..18] = camPosLocal, u32[19] = packedId.
 *
 * `packedId` occupies the 4 bytes a `vec3<f32>` leaves behind (12 bytes of data,
 * 16 bytes of alignment), so the struct carries the camera position for free —
 * the `RingUniforms.planetRadiusRatio` pad-slot trick. Declaring `camPosLocal`
 * after `packedId` instead would have opened a fresh 16-byte row and grown the
 * struct to 96, changing `minBindingSize` and the slot budget below with it.
 */
export const SPHERE_UNIFORM_BYTES = 80;
/**
 * Per-instance byte stride for the SCENE-STAR point pick (`vs`): posRelCamMpc
 * (float32x3, 12) + packedId (u32, 4) = 16. Byte-exact with the `@location`
 * offsets in starPointPick.wesl.
 */
export const POINT_INSTANCE_STRIDE = 16;
/**
 * Per-instance byte stride for the GLINT point pick (`vsGlint`): the scene-star
 * 16 plus a `bandClass` u32 (offset 16) = 20. The glint pipeline supplies this
 * wider vertex layout; the two pipelines share only the BIND-GROUP layout, so
 * their instance strides may differ. Byte-exact with `vsGlint`'s `@location(2)`.
 */
export const POINT_INSTANCE_STRIDE_GLINT = 20;

const SPHERE_PICK: ShaderSource = { label: 'bodyPick.spherePick', code: spherePickCode };
const STAR_POINT_PICK: ShaderSource = { label: 'bodyPick.starPointPick', code: starPointPickCode };

export const BODY_PICK_SPHERE_LAYOUT = bindGroupLayoutSpec('body-pick-sphere-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: SPHERE_UNIFORM_BYTES },
  },
]);

export const BODY_PICK_POINT_LAYOUT = bindGroupLayoutSpec('body-pick-point-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
]);

export function bodyPickSpherePipeline(reversedZ: boolean): RenderPipelineSpec {
  return {
    label: 'body-pick-sphere-pipeline',
    layout: [BODY_PICK_SPHERE_LAYOUT],
    vertex: {
      module: SPHERE_PICK,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: 12, // 3 × f32 position (per-vertex)
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
      ],
    },
    fragment: {
      module: SPHERE_PICK,
      entryPoint: 'fsPick',
      // r32uint: no blend (integer formats can't be blended). Depth resolves
      // overlapping spheres instead.
      targets: [{ format: 'r32uint' }],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // matches uvSphereMesh winding + the visual sphere bodies
      // `front`, not `back`: the mesh is a 5%-inflated PROXY the shader ray-traces
      // through, so the FAR hemisphere is the one that must rasterise. Culling
      // back faces instead would drop the body's pick entirely the moment the
      // camera crossed inside the proxy shell — a legal close approach, 5% of a
      // body radius above the surface. See `spherePick.wesl`.
      cullMode: 'front',
    },
    // NEAR0 depth profile — see the renderer header (Moon-in-front-of-Earth resolves).
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}

// One pipeline per vertex entry of starPointPick.wesl: 'vs' clamps true depth
// onto the scene-star band (the famous stars, whose within-far members sort
// physically); 'vsGlint' FORCES a per-instance CLASS band so sub-pixel planets/
// moons rank by importance (earth > planet > moon, unconditional — see the
// shader header). The two differ in the vertex entry AND the instance layout —
// 'vsGlint' reads a third `bandClass` attribute, widening the stride 16 → 20 —
// so the buffer layout follows the entry; the fragment, r32uint target, and NEAR0
// depth profile are identical. Both share ONE explicit layout, so a per-submit
// slot's bind group binds to either.
export function bodyPickPointPipeline(
  entryPoint: 'vs' | 'vsGlint',
  reversedZ: boolean,
): RenderPipelineSpec {
  const glint = entryPoint === 'vsGlint';
  return {
    label: glint ? 'body-pick-point-glint-pipeline' : 'body-pick-point-pipeline',
    layout: [BODY_PICK_POINT_LAYOUT],
    vertex: {
      module: STAR_POINT_PICK,
      entryPoint,
      buffers: [
        {
          arrayStride: glint ? POINT_INSTANCE_STRIDE_GLINT : POINT_INSTANCE_STRIDE,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' }, // posRelCamMpc
            { shaderLocation: 1, offset: 12, format: 'uint32' }, // packedId
            ...(glint
              ? ([
                  { shaderLocation: 2, offset: 16, format: 'uint32' }, // bandClass (glint only)
                ] as const)
              : []),
          ],
        },
      ],
    },
    fragment: {
      module: STAR_POINT_PICK,
      entryPoint: 'fsPick',
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
