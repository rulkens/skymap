import type { ClaimTimestampWrites } from '../../../../../../@types/gpu/timing/ClaimTimestampWrites';
import type { MeshShadowLedger } from '../../../../../../@types/rendering/MeshShadowLedger';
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
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { resourcesFor } from '../../../../resources/resourcesFor';
import type { MeshBodyDef } from '../../@types/MeshBodyDef';
import { MESH_SHADOW_DEPTH_UNIFORMS } from '../uniforms/meshShadowDepthUniforms';
import { ensureMeshShadowMap } from '../../utils/ensureMeshShadowMap';
import { meshShadowLayerView } from '../../utils/meshShadowLayerView';
import { MESH_SHADOW_LAYOUT } from '../layouts/meshShadowLayout';

/**
 * Hand the nearest resident `casters` a layer each (kept in `ledger`) and redraw only the layers whose mesh or
 * mesh-frame sun moved; encodes nothing when none did. A `mapPx` other than the array's re-makes
 * it at that size and redraws every layer. One timing slot spans every layer drawn: it opens on
 * the first pass, closes on the last.
 */
export const encodeMeshShadows: EncodeFn<
  MeshBodyDef,
  [
    ledger: MeshShadowLedger,
    casters: readonly MeshShadowCaster[],
    mapPx: number,
    claimTimestampWrites: ClaimTimestampWrites,
  ]
> = (encoder, mesh, ledger, casters, mapPx, claimTimestampWrites) => {
  const { device, pipelines, resources } = mesh;
  // A new size starts from an empty array: every held layer redraws below.
  const resized = resources.shadowMap.width !== mapPx;
  const shadowMap = ensureMeshShadowMap(mesh, mapPx);
  const ranked = casters
    .filter((caster) => resources.meshes.cache.has(caster.id))
    .sort((a, b) => a.cameraDistanceSq - b.cameraDistanceSq)
    .slice(0, MESH_SHADOW_SLOTS);
  const casterOf = new Map(ranked.map((caster) => [caster.id, caster]));
  const owners = assignMeshShadowSlots(
    ledger.layers.map((layer) => layer?.caster.id ?? null),
    ranked.map((caster) => caster.id),
  );
  const dirty: number[] = [];
  ledger.layers = owners.map((id, slot) => {
    if (id === null) return null;
    const caster = casterOf.get(id)!;
    const held = ledger.layers[slot];
    if (
      !resized &&
      held?.caster.id === id &&
      !meshShadowNeedsRender(held.rendered, caster.sunDirMesh)
    ) {
      return { ...held, caster };
    }
    dirty.push(slot);
    const radiusM = resources.meshes.cache.get(id)!.boundingRadiusM[0]!;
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
  ledger.ranked = ranked.map(
    (caster) => ledger.layers.find((layer) => layer?.caster.id === caster.id)!,
  );
  if (dirty.length === 0) return;

  const timestampWrites = claimTimestampWrites().timestampWrites;
  dirty.forEach((slot, i) => {
    const layer = ledger.layers[slot]!;
    const res = resources.meshes.cache.get(layer.caster.id)!;
    // One uniform buffer per layer: every dirty layer is encoded into the same submit, so a
    // shared buffer would hand all of them the last layer's matrix.
    const { matrix } = resourcesFor(device, resources.shadowLayers, String(slot));
    writeUniformBuffer(device, matrix, MESH_SHADOW_DEPTH_UNIFORMS, {
      lightFromMesh: narrowMat4(layer.shadow.lightFromMesh),
    });
    const pass = encoder.beginRenderPass({
      label: `meshBody-shadow-pass-${slot}`,
      colorAttachments: [],
      depthStencilAttachment: {
        view: meshShadowLayerView(shadowMap, slot),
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
    pass.setBindGroup(0, bindGroup(device, MESH_SHADOW_LAYOUT, { uniforms: matrix }));
    pass.setVertexBuffer(0, res.geometry.positions);
    pass.setIndexBuffer(res.geometry.index, res.geometry.indexFormat);
    pass.drawIndexed(res.geometry.indexCount);
    pass.end();
  });
};
