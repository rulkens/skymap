import { fake } from '../../../helpers/fake';
/**
 * composeSelectionRows, driven through the real selection rows via
 * `selectionResolverOver` — the composed resolver's dispatch and its
 * claim-then-decode focus-id contract. One describe per resolver
 * subject (pick, pick table, row extraction, focus id); the last describes pin
 * the composer's own dispatch behaviour that no single row's test could.
 */

// No chunks: a pool index is its ordinal.
vi.mock('../../../../src/layers/starCatalog/survey/utils/starRecordOrdinal', () => ({
  starRecordOrdinal: (_renderer: unknown, _source: unknown, poolIndex: number) => poolIndex,
}));
vi.mock('../../../../src/layers/starCatalog/survey/utils/starPoolRecordIndex', () => ({
  starPoolRecordIndex: (_renderer: unknown, _source: unknown, ordinal: number) => ordinal,
}));

import { describe, it, expect, vi } from 'vitest';
import { residencyOf } from '../../../fixtures/residencyOf';

import { selectionResolverOver } from '../../../support/selectionResolverOver';
import type {
  GalaxyRowFixture,
  StarRowFixture,
  StructureRowFixture,
} from '../../../support/selectionResolverOver';
import { composeSelectionRows } from '../../../../src/services/engine/selection/composeSelectionRows';
import { craftSelectionRow } from '../../../../src/layers/missions/selection/craftSelectionRow';
import { earthSceneSelectionRow } from '../../../../src/layers/earthScenes/selection/earthSceneSelectionRow';
import { zoneOfAvoidanceSelectionRow } from '../../../../src/layers/zoneOfAvoidance/selection/zoneOfAvoidanceSelectionRow';
import { blackHoleSelectionRow } from '../../../../src/layers/blackHoles/selection/blackHoleSelectionRow';
import { satellitesSelectionRow } from '../../../../src/layers/satellites/selection/satellitesSelectionRow';
import { buildSatelliteCatalog } from '../../../../tools/satellites/buildSatelliteCatalog';
import { ISS } from '../../../layers/satellites/fixtures/celestrakRecords';
import { unixMsToJulianDays } from '../../../../src/utils/time/unixMsToJulianDays';
import type { SatellitesRuntime } from '../../../../src/layers/satellites/@types/SatellitesRuntime';
import { NO_KINDS_OFF } from '../../../support/noKindsOff';
import { testPickCode } from '../../../support/testPickCode';
import { FAMOUS_GALAXY_NAMES } from '../../../../src/layers/galaxyCatalog/famousGalaxies/data/famousGalaxyNames.generated';
import { SCENE_STARS } from '../../../../src/layers/starCatalog/bodies/sceneStars';
import { SCENE_S_STARS } from '../../../../src/layers/starCatalog/bodies/sceneSStars';
import { SCENE_PLANETS } from '../../../../src/data/bodies/scenePlanets';
import { SCENE_EARTH } from '../../../../src/data/bodies/sceneEarth';
import { SOLAR_RADIUS_KM } from '../../../../src/data/bodies/solarRadiusKm';
import { SCALE_UNITS } from '../../../../src/data/scaleUnits';
import { SURFACE_STANDOFF_RADII } from '../../../../src/utils/camera/orbitCamera/clampDistance';
import { bodyDriverGeometry } from '../../../../src/utils/scene/bodyDriverGeometry';
import { deriveBodyStates } from '../../../../src/services/engine/frame/deriveBodyStates';
import { resolveStarRecord } from '../../../../src/layers/starCatalog/selection/utils/resolveStarRecord';
import { buildStarOctree } from '../../../../tools/stars/buildStarOctree';
import {
  encodeSkstCatalog,
  decodeSkstCatalog,
} from '../../../../src/data/starCatalog/starCatalogFormat';
import { CONST_J2000 } from '../../../../src/data/time/constJ2000';
import { makeGalaxyCatalog } from '../../../fixtures/makeGalaxyCatalog';

import type { GalaxyCatalog } from '../../../../packages/shared/src/@types/data/galaxyCatalog/GalaxyCatalog';
import type { StructureInfo } from '../../../../src/@types/data/structure/StructureInfo';
import type { Octree } from '../../../../src/@types/octree/Octree';
import { starOctreeFromSkst } from '../../../../src/layers/starCatalog/survey/utils/starOctreeFromSkst';
import type { SourceId } from '../../../../src/@types/data/SourceId';
import type { SelectionKindRow } from '../../../../src/@types/engine/layer/SelectionKindRow';
import type { StarColumns } from '../../../../src/layers/starCatalog/survey/@types/StarColumns';
import { asSceneBodyId } from '../../../../src/utils/scene/asSceneBodyId';
import {
  blackHolePickCode,
  missionsPickCode,
  satellitesPickCode,
  zoneOfAvoidancePickCode,
} from '../../../support/layerPickCodes';
import { placedStructureRow } from '../../../../src/layers/structure/selection/utils/placedStructureRow';
import { MILKY_WAY_ROW } from '../../../fixtures/milkyWayRow';
import { footprintRadiusMpc } from '../../../../src/utils/selection/footprintRadiusMpc';
import type { SelectionRefBase } from '../../../../src/@types/engine/selection/SelectionRefBase';

const SIM_DAYS = CONST_J2000;
const EARTH_POS = deriveBodyStates(SIM_DAYS).get(asSceneBodyId('earth'))!.positionMpc;

const virgo: StructureInfo = {
  type: 'structure',
  id: 'virgo',
  name: 'Virgo Cluster',
  category: 'galaxy-cluster',
  worldPos: [10, 0, 0],
  featured: true,
  physicalRadiusMpc: 2,
};

const VIRGO_ROW = placedStructureRow(virgo);

/** `rows` copies of one galaxy; a famous cloud needs the compiled-in table's length. */
function makeCloud(
  objId: bigint,
  pos: [number, number, number] = [1, 0, 0],
  rows = 1,
): GalaxyCatalog {
  const filled = (value: number) => new Float32Array(rows).fill(value);
  return makeGalaxyCatalog(rows, {
    positions: Float32Array.from({ length: rows * 3 }, (_, i) => pos[i % 3]!),
    spectroscopicZ: filled(0.01),
    magU: filled(18),
    magG: filled(17),
    magR: filled(16),
    magI: filled(16),
    magZ: filled(16),
    objIDs: new BigUint64Array(rows).fill(objId),
    diameterKpc: filled(30),
    axisRatio: filled(1),
  });
}

/** The galaxyCatalog Layer's slice of the composed resolver — its own two live reads. */
const galaxies: GalaxyRowFixture = {
  catalogs: new Map([
    ['sdss', makeCloud(1237668393006604288n, [1, 0, 0])],
    ['glade', makeCloud(99n, [1, 0, 0])],
    ['2mrs', makeCloud(2789n, [0, 1, 0])],
    ['famousGalaxy', makeCloud(0n, [1, 0, 0], FAMOUS_GALAXY_NAMES.length)],
  ]),
} as GalaxyRowFixture;

const ABSENT = { kind: 'absent' } as const;
const PENDING = { kind: 'pending' } as const;
const hit = <Ref extends SelectionRefBase>(ref: Ref) => ({ kind: 'hit' as const, ref });

/** Famous catalog row 0's compiled-in id: the one-row famous cloud above is that row. */
const FAMOUS_ID = FAMOUS_GALAXY_NAMES[0]!.id;

/** The same fixture with only the named sources loaded. */
function galaxiesWith(...sources: readonly SourceId[]): GalaxyRowFixture {
  return {
    ...galaxies,
    catalogs: new Map([...galaxies.catalogs].filter(([code]) => sources.includes(code))),
  } as GalaxyRowFixture;
}

const structures: StructureRowFixture = {
  byId: (id) => (id === 'virgo' ? virgo : null),
  byCategory: (cat) => (cat === 'galaxy-cluster' ? [virgo] : []),
};

/** The starCatalog Layer's slice of the composed resolver — its own live read. */
function starsFixture(catalog: Octree<StarColumns> | null): StarRowFixture {
  return fake<StarRowFixture>({
    surveys: new Map(catalog ? [['gaiaStars', { octree: catalog }]] : []),
    chunkStreams: new Map(),
  });
}

const resolver = selectionResolverOver(structures, galaxies, starsFixture(null));
/** The pick code the resolver's rows were built under, as `createLayers` binds it. */
const code = (layer: string, pickSourceId: string): number => testPickCode(layer)(pickSourceId);

// ─── resolvePick dispatch (was resolvePick.test.ts / resolvePickTable.test.ts) ──

describe('resolvePick, composed', () => {
  it('null pick → null', () => {
    expect(resolver.resolvePick(null)).toBeNull();
  });

  it('maps a galaxy pick to its record ref, or null when its source is not loaded', () => {
    expect(
      resolver.resolvePick({ sourceCode: code('galaxyCatalog', 'glade'), localIdx: 0 }),
    ).toEqual({
      type: 'galaxyCatalog',
      source: 'glade',
      index: 0,
    });
    expect(
      resolver.resolvePick({ sourceCode: code('galaxyCatalog', 'desiDeep'), localIdx: 3 }),
    ).toBeNull();
  });

  it('maps a structure code to a durable-id ref, or null with no backing record', () => {
    expect(
      resolver.resolvePick({ sourceCode: code('structure', 'galaxy-cluster'), localIdx: 0 }),
    ).toEqual({
      type: 'structure',
      id: 'virgo',
    });
    expect(
      resolver.resolvePick({ sourceCode: code('structure', 'galaxy-cluster'), localIdx: 99 }),
    ).toBeNull();
  });

  it('maps a milkyWay code to the singleton ref', () => {
    expect(resolver.resolvePick({ sourceCode: code('milkyWay', 'milkyWay'), localIdx: 0 })).toEqual(
      {
        type: 'milkyWay',
      },
    );
  });

  it('warns and returns null for a non-pickable code', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(resolver.resolvePick({ sourceCode: 62, localIdx: 0 })).toBeNull();
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('maps every star code to the one positional star ref', () => {
    // The seeded codes used to resolve to a BODY ref (spec §7 reverses that):
    // identity follows the physics, so all four codes land on the star arm.
    expect(
      resolver.resolvePick({ sourceCode: code('starCatalog', 'gaiaStars'), localIdx: 42 }),
    ).toEqual({
      type: 'starCatalog',
      source: 'gaiaStars',
      index: 42,
    });
    const idx = SCENE_STARS.length - 1;
    expect(
      resolver.resolvePick({ sourceCode: code('starCatalog', 'famousStar'), localIdx: idx }),
    ).toEqual({
      type: 'starCatalog',
      source: 'famousStar',
      index: idx,
    });
    expect(resolver.resolvePick({ sourceCode: code('starCatalog', 'sun'), localIdx: 0 })).toEqual({
      type: 'starCatalog',
      source: 'sun',
      index: 0,
    });
  });

  it('an out-of-range body pick index resolves to null', () => {
    expect(
      resolver.resolvePick({ sourceCode: code('body', 'planet'), localIdx: SCENE_PLANETS.length }),
    ).toBeNull();
    expect(resolver.resolvePick({ sourceCode: code('body', 'earth'), localIdx: 1 })).toBeNull();
  });
});

// ─── extractRow dispatch (was extractSelectionRow.test.ts) ──────────────────

describe('extractRow, composed', () => {
  it('null ref → null', () => {
    expect(resolver.extractRow(null, SIM_DAYS)).toBeNull();
  });

  it('galaxy ref → GalaxyRow', () => {
    const row = resolver.extractRow({ type: 'galaxyCatalog', source: 'sdss', index: 0 }, SIM_DAYS);
    expect(row).toMatchObject({ type: 'galaxyCatalog', source: 'sdss', index: 0 });
  });

  it('galaxy ref to an unloaded cloud → null', () => {
    expect(
      resolver.extractRow({ type: 'galaxyCatalog', source: 'desiDeep', index: 0 }, SIM_DAYS),
    ).toBeNull();
  });

  it('structure ref → the StructureInfo by id', () => {
    expect(resolver.extractRow({ type: 'structure', id: 'virgo' }, SIM_DAYS)).toEqual(
      placedStructureRow(virgo),
    );
  });

  it('milkyWay ref → the singleton tag', () => {
    expect(resolver.extractRow({ type: 'milkyWay' }, SIM_DAYS)).toEqual(MILKY_WAY_ROW);
  });

  it('body ref → a self-contained row resolved at the passed simDays', () => {
    const row = resolver.extractRow({ type: 'body', id: asSceneBodyId('earth') }, SIM_DAYS);
    expect(row).toEqual({
      type: 'body',
      id: SCENE_EARTH.id,
      label: SCENE_EARTH.label,
      positionMpc: EARTH_POS,
      radiusMpc: footprintRadiusMpc(bodyDriverGeometry('earth')),
      driver: bodyDriverGeometry('earth'),
    });

    const laterSimDays = SIM_DAYS + 200;
    const expectedLater = deriveBodyStates(laterSimDays).get(asSceneBodyId('earth'))!.positionMpc;
    const rowLater = resolver.extractRow(
      { type: 'body', id: asSceneBodyId('earth') },
      laterSimDays,
    );
    expect(rowLater).toEqual({
      type: 'body',
      id: SCENE_EARTH.id,
      label: SCENE_EARTH.label,
      positionMpc: [...expectedLater],
      radiusMpc: footprintRadiusMpc(bodyDriverGeometry('earth')),
      driver: bodyDriverGeometry('earth'),
    });
  });

  it('body ref with an unknown seed id → null', () => {
    expect(
      resolver.extractRow({ type: 'body', id: asSceneBodyId('krypton') }, SIM_DAYS),
    ).toBeNull();
  });

  it('survey star ref resolves against the loaded catalog', async () => {
    const catalog = await makeStarCatalog();
    const starResolver = selectionResolverOver(structures, galaxies, starsFixture(catalog));
    const record = resolveStarRecord(catalog, residencyOf(), 1)!;
    expect(
      starResolver.extractRow({ type: 'starCatalog', source: 'gaiaStars', index: 1 }, SIM_DAYS),
    ).toEqual({
      type: 'starCatalog',
      source: 'gaiaStars',
      index: 1,
      id: null,
      label: 'Field star',
      positionMpc: record.positionMpc,
      radiusM: SOLAR_RADIUS_KM * SCALE_UNITS.KM_TO_M,
      absMag: record.absMag,
      bpRp: record.bpRp,
      radiusMpc: SOLAR_RADIUS_KM * SCALE_UNITS.KM_TO_MPC,
      // A survey star poses from no table: `poseId` null is what keeps the
      // follow rows and the approach tilt off it, as `focusDriverId` once did.
      driver: {
        poseId: null,
        boundingRadiusM: SOLAR_RADIUS_KM * SCALE_UNITS.KM_TO_M,
        footprintRadiusM: SOLAR_RADIUS_KM * SCALE_UNITS.KM_TO_M,
        groundRadiusM: SOLAR_RADIUS_KM * SCALE_UNITS.KM_TO_M,
        standoffRadii: SURFACE_STANDOFF_RADII,
      },
    });
  });

  it('survey star ref against no loaded catalog → null', () => {
    expect(
      resolver.extractRow({ type: 'starCatalog', source: 'gaiaStars', index: 0 }, SIM_DAYS),
    ).toBeNull();
  });

  it('a seeded star ref carries its durable id, label and photosphere, with no bin loaded', () => {
    const idx = SCENE_STARS.findIndex((star) => star.id === 'sirius');
    const sirius = SCENE_STARS[idx]!;
    expect(
      resolver.extractRow({ type: 'starCatalog', source: 'famousStar', index: idx }, SIM_DAYS),
    ).toEqual({
      type: 'starCatalog',
      source: 'famousStar',
      index: idx,
      id: 'sirius',
      label: sirius.label,
      positionMpc: [...deriveBodyStates(SIM_DAYS).get(asSceneBodyId('sirius'))!.positionMpc],
      radiusM: sirius.surface.datumRadiusM,
      radiusMpc: sirius.surface.datumRadiusM * SCALE_UNITS.M_TO_MPC,
      // A seeded star poses from its own seed id — the S-star / famous-star
      // half of the arm→poseId mapping.
      driver: {
        poseId: 'sirius',
        boundingRadiusM: sirius.surface.datumRadiusM,
        footprintRadiusM: sirius.surface.datumRadiusM,
        groundRadiusM: sirius.surface.datumRadiusM,
        standoffRadii: SURFACE_STANDOFF_RADII,
      },
    });
  });

  it('an out-of-range seeded star index → null', () => {
    expect(
      resolver.extractRow(
        { type: 'starCatalog', source: 'famousStar', index: SCENE_STARS.length },
        SIM_DAYS,
      ),
    ).toBeNull();
  });
});

async function makeStarCatalog(): Promise<Octree<StarColumns>> {
  const octree = buildStarOctree(
    [
      { mortonIndex: 0, offset: [3, 1, 2], absMag: 5, bpRp: 0.3 },
      { mortonIndex: 0, offset: [7, 8, 9], absMag: 4, bpRp: 0.5 },
    ],
    { mortonBitsPerAxis: 9, cellEdgePc: 1.0, gridOrigin: [0, 0, 0] },
  );
  return starOctreeFromSkst(await decodeSkstCatalog(await encodeSkstCatalog(octree)));
}

// ─── resolveFocusId / focusIdOf (was resolveFocusId.test.ts) ────────────────

describe('resolveFocusId, composed', () => {
  it('empty id → absent', () => {
    expect(resolver.resolveFocusId('')).toEqual(ABSENT);
  });

  it('sdss-<objId> → galaxy ref at the matching index; unmatched → absent, unloaded → pending', () => {
    expect(resolver.resolveFocusId('sdss-1237668393006604288')).toEqual(
      hit({
        type: 'galaxyCatalog',
        source: 'sdss',
        index: 0,
      }),
    );
    expect(resolver.resolveFocusId('sdss-9999')).toEqual(ABSENT);
    const noSdss = selectionResolverOver(structures, galaxiesWith());
    expect(noSdss.resolveFocusId('sdss-1237668393006604288')).toEqual(PENDING);
  });

  it('pgc-<objId> → GLADE first, then 2MRS', () => {
    expect(resolver.resolveFocusId('pgc-99')).toEqual(
      hit({
        type: 'galaxyCatalog',
        source: 'glade',
        index: 0,
      }),
    );
    expect(resolver.resolveFocusId('pgc-2789')).toEqual(
      hit({
        type: 'galaxyCatalog',
        source: '2mrs',
        index: 0,
      }),
    );
  });

  it('famous id → galaxy ref; unknown famous id → absent', () => {
    expect(resolver.resolveFocusId(FAMOUS_ID)).toEqual(
      hit({
        type: 'galaxyCatalog',
        source: 'famousGalaxy',
        index: 0,
      }),
    );
    expect(resolver.resolveFocusId('ngc9999')).toEqual(ABSENT);
  });

  it('an unloaded famous id is claimed but pending', () => {
    // A compiled-in id but the FamousGalaxy cloud absent: D6'2's deferral, not an unclaimed miss.
    const noCloud = selectionResolverOver(structures, galaxiesWith('sdss', 'glade', '2mrs'));
    expect(noCloud.resolveFocusId(FAMOUS_ID)).toEqual(PENDING);
  });

  it('galaxy-cluster-<seed> → structure ref with the durable id', () => {
    expect(resolver.resolveFocusId('galaxy-cluster-virgo')).toEqual(
      hit({
        type: 'structure',
        id: 'galaxy-cluster-virgo',
      }),
    );
  });

  it('structure id with invalid chars → absent', () => {
    expect(resolver.resolveFocusId('galaxy-cluster-virgo m87')).toEqual(ABSENT);
  });

  it('round-trips a milkyWay ref through encode → decode', () => {
    const id = resolver.focusIdOf({ type: 'milkyWay' });
    expect(id).not.toBeNull();
    expect(resolver.resolveFocusId(id!)).toEqual(hit({ type: 'milkyWay' }));
  });

  it('body-<unknownSeed> → absent; round-trips a known body ref', () => {
    expect(resolver.resolveFocusId('body-krypton')).toEqual(ABSENT);
    // A star is not a body id any more (spec §6), so its old link decodes to nothing.
    expect(resolver.resolveFocusId('body-sirius')).toEqual(ABSENT);
    const id = resolver.focusIdOf({ type: 'body', id: asSceneBodyId('earth') });
    expect(id).toBe('body-earth');
    expect(resolver.resolveFocusId(id!)).toEqual(hit({ type: 'body', id: 'earth' }));
  });

  it('round-trips a seeded star id from every seeded table', async () => {
    const siriusIdx = SCENE_STARS.findIndex((star) => star.id === 'sirius');
    const cases: readonly (readonly [string, SelectionRefBase])[] = [
      ['star-sirius', { type: 'starCatalog', source: 'famousStar', index: siriusIdx }],
      ['star-sun', { type: 'starCatalog', source: 'sun', index: 0 }],
      [
        'star-s2',
        {
          type: 'starCatalog',
          source: 'sStar',
          index: SCENE_S_STARS.findIndex((star) => star.id === 's2'),
        },
      ],
    ];
    for (const [id, ref] of cases) {
      // Seeded ids decode with no bin loaded at all — only a survey index defers.
      expect(resolver.resolveFocusId(id)).toEqual(hit(ref));
      expect(resolver.focusIdOf(ref)).toBe(id);
    }
    expect(resolver.resolveFocusId('star-krypton')).toEqual(ABSENT);
  });

  it('star-<index> is pending until a survey catalog is loaded, then round-trips', async () => {
    // D6'1: the link defers at the REF stage, so the deep link lands when the
    // bin commits instead of resolving to a record nothing can extract.
    expect(resolver.resolveFocusId('star-42')).toEqual(PENDING);

    const loaded = selectionResolverOver(
      structures,
      galaxies,
      starsFixture(await makeStarCatalog()),
    );
    const ref: SelectionRefBase = { type: 'starCatalog', source: 'gaiaStars', index: 42 };
    expect(loaded.resolveFocusId('star-42')).toEqual(hit(ref));
    expect(loaded.focusIdOf(ref)).toBe('star-42');
    expect(loaded.resolveFocusId('star-0')).toEqual(
      hit({
        type: 'starCatalog',
        source: 'gaiaStars',
        index: 0,
      }),
    );
    expect(loaded.resolveFocusId('star-abc')).toEqual(ABSENT);
    expect(loaded.resolveFocusId('star--1')).toEqual(ABSENT);
    expect(loaded.resolveFocusId('star-1e3')).toEqual(ABSENT);
    expect(loaded.resolveFocusId('star-1.5')).toEqual(ABSENT);
  });

  it('pos@ra,dec → nearest galaxy ref within 30 arcsec; beyond it pending, malformed absent', () => {
    const posOnly = selectionResolverOver(structures, galaxiesWith('sdss'));
    expect(posOnly.resolveFocusId('pos@0.0000,0.0000')).toEqual(
      hit({
        type: 'galaxyCatalog',
        source: 'sdss',
        index: 0,
      }),
    );
    // A miss stays pending while any source (DESI, Milliquas here) has not committed.
    expect(resolver.resolveFocusId('pos@90.0000,89.0000')).toEqual(PENDING);
    expect(resolver.resolveFocusId('pos@1,2,3,4')).toEqual(ABSENT);
  });
});

describe('focusIdOf ∘ resolveFocusId round-trip', () => {
  it('SDSS ref (large objId) → sdss-<objId> → same ref', () => {
    const ref: SelectionRefBase = { type: 'galaxyCatalog', source: 'sdss', index: 0 };
    const id = resolver.focusIdOf(ref);
    expect(id).toBe('sdss-1237668393006604288');
    expect(resolver.resolveFocusId(id!)).toEqual(hit(ref));
  });

  it('GLADE ref (objId 0n) → pos@ra,dec,dMpc → same ref; the legacy two-part id still decodes', () => {
    // objId 0 is the "no durable id" sentinel, so the encoder falls back to
    // the positional form — only GLADE is loaded, and with that objId.
    const posDeps = selectionResolverOver(structures, {
      ...galaxies,
      catalogs: new Map([['glade', makeCloud(0n, [1, 0, 0])]]),
    } as GalaxyRowFixture);
    const ref: SelectionRefBase = { type: 'galaxyCatalog', source: 'glade', index: 0 };
    const id = posDeps.focusIdOf(ref);
    expect(id).toBe('pos@0.0000,0.0000,1.00');
    expect(posDeps.resolveFocusId(id!)).toEqual(hit(ref));
    expect(posDeps.resolveFocusId('pos@0.0000,0.0000')).toEqual(hit(ref));
    // A distance names a shell: the same direction 2 Mpc further holds nothing.
    expect(posDeps.resolveFocusId('pos@0.0000,0.0000,3.00')).toEqual(PENDING);
  });

  it('FamousGalaxy ref → famous seed id → same ref', () => {
    const ref: SelectionRefBase = { type: 'galaxyCatalog', source: 'famousGalaxy', index: 0 };
    const id = resolver.focusIdOf(ref);
    expect(id).toBe(FAMOUS_ID);
    expect(resolver.resolveFocusId(id!)).toEqual(hit(ref));
  });

  it('GLADE ref with a catalog id → pgc-<objId> → same ref', () => {
    const ref: SelectionRefBase = { type: 'galaxyCatalog', source: 'glade', index: 0 };
    const id = resolver.focusIdOf(ref);
    expect(id).toBe('pgc-99');
    expect(resolver.resolveFocusId(id!)).toEqual(hit(ref));
  });

  it('structure ref → its durable id → same ref', () => {
    const virgoId = 'galaxy-cluster-virgo';
    const ref: SelectionRefBase = { type: 'structure', id: virgoId };
    expect(resolver.focusIdOf(ref)).toBe(virgoId);
    expect(resolver.resolveFocusId(virgoId)).toEqual(hit(ref));
  });
});

// Kinds whose rows the shared resolver above does not compose: every Layer's
// row-encoder pinned to the literal `#focus=` id links in the wild carry.
describe('focusIdOf over the Layers the shared resolver omits', () => {
  const { catalog } = buildSatelliteCatalog(
    [{ group: { group: 'active', class: 'active' }, records: [ISS] }],
    0,
  );
  const full = composeSelectionRows(
    () => [
      craftSelectionRow(missionsPickCode()),
      earthSceneSelectionRow(),
      zoneOfAvoidanceSelectionRow(zoneOfAvoidancePickCode()),
      blackHoleSelectionRow(blackHolePickCode()),
      satellitesSelectionRow(
        fake<SatellitesRuntime>({
          propagator: { catalog: () => catalog },
          pickCode: satellitesPickCode(),
        }),
      ),
    ],
    () => NO_KINDS_OFF,
  );
  const AT = unixMsToJulianDays(Date.parse('2026-10-28T12:00:00Z'));
  const IDS: [string, SelectionRefBase, string | null][] = [
    ['craft', { type: 'craft', id: 'hubble' as never }, 'body-hubble'],
    ['earth scene', { type: 'earthScene', id: 'soendermarken' as never }, 'body-soendermarken'],
    ['zone of avoidance', { type: 'zoneOfAvoidance' }, null],
    ['black hole', { type: 'blackHole', id: 'sgr-a-star' as never }, 'blackhole-sgr-a-star'],
    ['satellite', { type: 'satellite', noradId: 25544 }, 'satellite-25544'],
  ];

  it.each(IDS)('%s', (_name, ref, id) => {
    // Each ref is extracted first so a row that cannot resolve fails here
    // rather than encoding a stale id.
    expect(full.extractRow(ref, AT)).not.toBeNull();
    expect(full.focusIdOf(ref)).toBe(id);
  });
});

// ─── the composer's own contract, over stub rows ────────────────────────────

describe('composeSelectionRows — claim-then-decode contract', () => {
  function stubRow(
    type: string,
    prefix: string,
    decode: NonNullable<SelectionKindRow['focusId']>['decode'],
  ): SelectionKindRow {
    return fake<SelectionKindRow>({
      type,
      pickSources: [],
      resolvePick: () => null,
      extractRow: () => null,
      focusId: {
        claims: (id: string) => id.startsWith(prefix),
        decode,
        encode: () => null,
      },
    });
  }

  it('a claiming row is authoritative even when its decode is absent', () => {
    const decodeY = vi.fn(() => hit({ type: 'y' }));
    const rows = [stubRow('x', 'x-', () => ABSENT), stubRow('y', 'y-', decodeY)];
    const composed = composeSelectionRows(
      () => rows,
      () => NO_KINDS_OFF,
    );
    expect(composed.resolveFocusId('x-1')).toEqual(ABSENT);
    expect(decodeY).not.toHaveBeenCalled();
  });

  it('resolveFocusId answers absent when no row claims the id', () => {
    const decode = vi.fn(() => hit({ type: 'x' }));
    const rows = [stubRow('x', 'x-', decode)];
    const composed = composeSelectionRows(
      () => rows,
      () => NO_KINDS_OFF,
    );
    expect(composed.resolveFocusId('z-1')).toEqual(ABSENT);
    expect(decode).not.toHaveBeenCalled();
  });

  it("resolveFocusId passes a claiming row's pending through", () => {
    const composed = composeSelectionRows(
      () => [stubRow('x', 'x-', () => PENDING)],
      () => NO_KINDS_OFF,
    );
    expect(composed.resolveFocusId('x-1')).toEqual(PENDING);
  });

  it('rowsOf is read on every call', () => {
    let calls = 0;
    const composed = composeSelectionRows(
      () => {
        calls++;
        return calls === 1 ? [] : [stubRow('x', 'x-', () => hit({ type: 'x' }))];
      },
      () => NO_KINDS_OFF,
    );
    expect(composed.resolveFocusId('x-1')).toEqual(ABSENT);
    expect(composed.resolveFocusId('x-1')).toEqual(hit({ type: 'x' }));
    expect(calls).toBe(2);
  });
});

// ─── picking off list (resolvePick only) ───────────────────────────────────

describe('composeSelectionRows — picking gate', () => {
  const STUB_CODE = 7;
  const structureRow: SelectionKindRow = {
    type: 'structure',
    pickSources: [STUB_CODE],
    resolvePick: () => ({ type: 'structure', id: 'virgo' }),
    encodePick: () => null,
    extractRow: () => VIRGO_ROW,
    focusId: {
      claims: (id) => id.startsWith('galaxy-cluster-'),
      decode: () => hit({ type: 'structure' as const, id: 'virgo' }),
      encode: () => 'galaxy-cluster-virgo',
    },
  };

  it('a kind in the off list resolves no pick but still extracts its row and decodes its focus id', () => {
    const pick = { sourceCode: STUB_CODE, localIdx: 0 };
    const noneOff = composeSelectionRows(
      () => [structureRow],
      () => [],
    );
    expect(noneOff.resolvePick(pick)).toEqual({ type: 'structure', id: 'virgo' });

    const structureOff = composeSelectionRows(
      () => [structureRow],
      () => ['structure'],
    );
    expect(structureOff.resolvePick(pick)).toBeNull();
    expect(structureOff.extractRow({ type: 'structure', id: 'virgo' }, SIM_DAYS)).toBe(VIRGO_ROW);
    expect(structureOff.resolveFocusId('galaxy-cluster-virgo')).toEqual(
      hit({ type: 'structure', id: 'virgo' }),
    );
    expect(structureOff.focusIdOf({ type: 'structure', id: 'virgo' })).toBe('galaxy-cluster-virgo');
  });
});
