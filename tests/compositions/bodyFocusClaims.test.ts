/**
 * Every scene body deep-links as `body-<id>`, a prefix four kinds share: `body`, missions'
 * `craft`, earthScenes' `earthScene`, probeSpheres' `probeSphere` and eye's `eye`. Each claims only its own ids; a body nobody claims opens
 * nothing, and two claimants make every resolve throw. Only the seeded stars stay unclaimed here
 * (they deep-link as `star-<id>`).
 */

import { describe, expect, it } from 'vitest';
import { composeSelectionRows } from '../../src/services/engine/selection/composeSelectionRows';
import { bodyLayer } from '../../src/layers/body/layer';
import { missionsLayer } from '../../src/layers/missions/layer';
import { earthScenesLayer } from '../../src/layers/earthScenes/layer';
import { probeSpheresLayer } from '../../src/layers/probeSpheres/layer';
import { eyeLayer } from '../../src/layers/eye/layer';
import { MISSION_CRAFT_IDS } from '../../src/layers/missions/craft/present/missionCraftIds';
import { EARTH_SCENE_BODY_IDS } from '../../src/layers/earthScenes/scenes/data/earthSceneBodyIds';
import { PROBE_SPHERE_ROSTER } from '../../src/layers/probeSpheres/spheres/data/probeSphereRoster';
import { EYE_ROSTER } from '../../src/layers/eye/globe/data/eyeRoster';
import { SCENE_BODIES } from '../../src/data/bodies/sceneBodies';
import { SCENE_SUN } from '../../src/layers/starCatalog/bodies/sceneSun';
import { SCENE_STARS } from '../../src/layers/starCatalog/bodies/sceneStars';
import { SCENE_S_STARS } from '../../src/layers/starCatalog/bodies/sceneSStars';
import { isBodyKindId } from '../../src/layers/body/selection/present/isBodyKindId';
import { bodyPickCodes, missionsPickCode } from '../support/layerPickCodes';
import { NO_KINDS_OFF } from '../support/noKindsOff';

const STAR_IDS = new Set<string>([...SCENE_SUN, ...SCENE_STARS, ...SCENE_S_STARS].map((s) => s.id));

const resolver = composeSelectionRows(
  () => [
    ...bodyLayer.selection!.rows({ pickCodes: bodyPickCodes() } as never),
    ...missionsLayer.selection!.rows({ pickCode: missionsPickCode() } as never),
    ...earthScenesLayer.selection!.rows(undefined as never),
    ...probeSpheresLayer.selection!.rows(undefined as never),
    ...eyeLayer.selection!.rows(undefined as never),
  ],
  () => NO_KINDS_OFF,
);

describe('body-<id> focus claims', () => {
  it("every scene body's focus id is claimed by the kind that owns it", () => {
    expect(EARTH_SCENE_BODY_IDS.size).toBeGreaterThan(0);
    for (const { id } of SCENE_BODIES) {
      const resolution = resolver.resolveFocusId(`body-${id}`);
      const kind = MISSION_CRAFT_IDS.has(id)
        ? 'craft'
        : EARTH_SCENE_BODY_IDS.has(id)
          ? 'earthScene'
          : PROBE_SPHERE_ROSTER.has(id)
            ? 'probeSphere'
            : EYE_ROSTER.has(id)
              ? 'eye'
              : isBodyKindId(id)
                ? 'body'
                : null;
      if (kind === null) {
        expect(STAR_IDS.has(id), `${id} is owned by no kind`).toBe(true);
        expect(resolution).toEqual({ kind: 'absent' });
        continue;
      }
      expect(resolution).toEqual({ kind: 'hit', ref: { type: kind, id } });
      expect(resolver.focusIdOf({ type: kind, id })).toBe(`body-${id}`);
    }
  });
});
