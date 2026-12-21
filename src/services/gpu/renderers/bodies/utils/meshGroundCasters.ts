import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { MeshGroundCaster } from '../../../../../@types/rendering/MeshGroundCaster';
import { MESH_SHADOW_GROUND_CASTERS } from '../../../../../data/mesh/meshShadowMap';
import { meshShadowLightFromEye } from '../../../../../utils/meshBodies/meshShadowLightFromEye';
import { meshShadowLightFromLocal } from '../../../../../utils/meshBodies/meshShadowLightFromLocal';
import { narrowMat4 } from '../../../../../utils/math/narrowMat4';
import type { MeshShadowLedger } from '../../../../../@types/rendering/MeshShadowLedger';

/**
 * Up to `MESH_SHADOW_GROUND_CASTERS` site bodies on `hostId` holding a layer, nearest first,
 * each with its matrix from a point relative to the eye at `eyeRelBodyM` (host axes, metres).
 */
export function meshGroundCasters(
  ledger: MeshShadowLedger,
  hostId: string,
  eyeRelBodyM: Readonly<Vec3>,
): readonly MeshGroundCaster[] {
  return ledger.ranked
    .filter((layer) => layer.caster.groundHostId === hostId)
    .slice(0, MESH_SHADOW_GROUND_CASTERS)
    .map(({ shadow, caster }) => ({
      slot: shadow.slot,
      lightFromEye: narrowMat4(
        meshShadowLightFromEye(
          meshShadowLightFromLocal(shadow.lightFromMesh, caster.rotM),
          eyeRelBodyM,
          caster.posM,
        ),
      ),
    }));
}
