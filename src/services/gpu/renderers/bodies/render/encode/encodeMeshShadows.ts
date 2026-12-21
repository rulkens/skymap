import type { ClaimTimestampWrites } from '../../../../../../@types/gpu/timing/ClaimTimestampWrites';
import type { MeshShadowCaster } from '../../../../../../@types/rendering/MeshShadowCaster';
import type { EncodeFn } from '../../../../../../@types/rendering/EncodeFn';
import {
  MESH_SHADOW_SLOTS,
  MESH_SHADOW_SPHERE_PAD,
} from '../../../../../../data/mesh/meshShadowMap';
import { assignMeshShadowSlots } from '../../../../../../utils/meshBodies/assignMeshShadowSlots';
import { meshShadowLightFromMesh } from '../../../../../../utils/meshBodies/meshShadowLightFromMesh';
import { meshShadowNeedsRender } from '../../../../../../utils/meshBodies/meshShadowNeedsRender';
import { narrowMat4 } from '../../../../../../utils/math/narrowMat4';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { resourcesFor } from '../../../../resources/resourcesFor';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { MESH_SHADOW_DEPTH_UNIFORMS } from '../../data/meshShadowDepthUniforms';
import { ensureMeshShadowMap } from '../../utils/ensureMeshShadowMap';
import { MESH_SHADOW_LAYOUT } from '../layouts/meshShadowLayout';

/**
 * Hand the nearest resident `casters` a layer each and redraw only the layers whose mesh or
 * mesh-frame sun moved; encodes nothing when none did. A `mapPx` other than the array's re-makes
 * it at that size and redraws every layer. One timing slot spans every layer drawn: it opens on
 * the first pass, closes on the last.
 */
export const encodeMeshShadows: EncodeFn<
  MeshBodyDef,
  [casters: readonly MeshShadowCaster[], mapPx: number, claimTimestampWrites: ClaimTimestampWrites]
> = (encoder, mesh, casters, mapPx, claimTimestampWrites) => {
  const { device, pipelines, resources } = mesh;
  const state = resources.shadow;
  // A new size starts from an empty array: every held layer redraws below.
  const resized = state.map?.mapPx !== mapPx;
  const map = ensureMeshShadowMap(mesh, mapPx);
  const ranked = casters
    .filter((caster) => resources.meshes.has(caster.id))
    .sort((a, b) => a.cameraDistanceSq - b.cameraDistanceSq)
    .slice(0, MESH_SHADOW_SLOTS);
  const casterOf = new Map(ranked.map((caster) => [caster.id, caster]));
  const owners = assignMeshShadowSlots(
    state.layers.map((layer) => layer?.caster.id ?? null),
    ranked.map((caster) => caster.id),
  );
  const dirty: number[] = [];
  state.layers = owners.map((id, slot) => {
    if (id === null) return null;
    const caster = casterOf.get(id)!;
    const held = state.layers[slot];
    if (
      !resized &&
      held?.caster.id === id &&
      !meshShadowNeedsRender(held.rendered, caster.sunDirMesh)
    ) {
      return { ...held, caster };
    }
    dirty.push(slot);
    const radiusM = resources.meshes.get(id)!.boundingRadiusM;
    return {
      rendered: caster.sunDirMesh,
      shadow: {
        slot,
        lightFromMesh: meshShadowLightFromMesh(caster.sunDirMesh, radiusM),
        texelM: (2 * radiusM * MESH_SHADOW_SPHERE_PAD) / mapPx,
      },
      caster,
    };
  });
  state.ranked = ranked.map(
    (caster) => state.layers.find((layer) => layer?.caster.id === caster.id)!,
  );
  if (dirty.length === 0) return;

  const timestampWrites = claimTimestampWrites().timestampWrites;
  dirty.forEach((slot, i) => {
    const layer = state.layers[slot]!;
    const res = resources.meshes.get(layer.caster.id)!;
    // One uniform buffer per layer: every dirty layer is encoded into the same submit, so a
    // shared buffer would hand all of them the last layer's matrix.
    const { matrix } = resourcesFor(device, resources.shadowLayers, String(slot));
    writeUniforms(MESH_SHADOW_DEPTH_UNIFORMS, resources.shadowScratch, {
      lightFromMesh: narrowMat4(layer.shadow.lightFromMesh),
    });
    device.queue.writeBuffer(matrix, 0, resources.shadowScratch as GPUAllowSharedBufferSource);
    const pass = encoder.beginRenderPass({
      label: `meshBody-shadow-pass-${slot}`,
      colorAttachments: [],
      depthStencilAttachment: {
        view: map.layerViews[slot]!,
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
      // A middle pass carries none: WebGPU rejects timestampWrites naming no index.
      ...(timestampWrites &&
        (i === 0 || i === dirty.length - 1) && {
          timestampWrites: {
            querySet: timestampWrites.querySet,
            ...(i === 0 && {
              beginningOfPassWriteIndex: timestampWrites.beginningOfPassWriteIndex,
            }),
            ...(i === dirty.length - 1 && {
              endOfPassWriteIndex: timestampWrites.endOfPassWriteIndex,
            }),
          },
        }),
    });
    pass.setPipeline(pipelines.shadow);
    pass.setBindGroup(0, cachedBindGroup(device, MESH_SHADOW_LAYOUT, matrix));
    pass.setVertexBuffer(0, res.vertexBuffers[0]!);
    pass.setIndexBuffer(res.indexBuffer, 'uint32');
    pass.drawIndexed(res.indexCount);
    pass.end();
  });
};
