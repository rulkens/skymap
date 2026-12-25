import { fake } from '../../../../helpers/fake';
/**
 * fieldStarSpherePass — unit tests for the close-range field-star sphere whose
 * PRESENCE is derived from PROXIMITY, not selection.
 *
 * The un-braid this suite pins: the layer draws a solar-radius sphere for the
 * nearest catalogued star the camera has descended into resolving range of —
 * with NO reference to `state.selectionRows`. Clicking the background (which
 * nulls both selection slots) must not blink the sphere out while the camera
 * still sits at solar-radius range. Selection only decorates (halo, InfoCard);
 * it never decides whether the body exists.
 *
 * A distance HYSTERESIS band guards the presence flag against threshold strobe
 * under camera jitter: a star turns ON once its sphere clears STAR_RESOLVE_PX
 * and stays ON until it recedes below 0.8×STAR_RESOLVE_PX. Between those
 * distances the answer depends on the stored state — present stays present,
 * absent stays absent — which the two-sub-case hysteresis test exercises.
 */

import { describe, it, expect, vi } from 'vitest';
import { residencyOf } from '../../../../fixtures/residencyOf';

import { fieldStarSpherePass } from '../../../../../src/layers/starCatalog/resolvedStars/passes/fieldStarSpherePass';
import { resolveStarRecord } from '../../../../../src/layers/starCatalog/selection/utils/resolveStarRecord';
import { buildStarOctree } from '../../../../../tools/stars/buildStarOctree';
import type { OctreeResidency } from '../../../../../src/@types/octree/OctreeResidency';
import type { OctreeLeafStar, StarOctreeGrid } from '../../../../../tools/stars/buildStarOctree';
import {
  encodeSkstCatalog,
  decodeSkstCatalog,
} from '../../../../../src/data/starCatalog/starCatalogFormat';
import type { Octree } from '../../../../../src/@types/octree/Octree';
import { starOctreeFromSkst } from '../../../../../src/layers/starCatalog/survey/utils/starOctreeFromSkst';
import { SOLAR_RADIUS_KM } from '../../../../../src/data/bodies/solarRadiusKm';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { STAR_RESOLVE_PX } from '../../../../../src/layers/starCatalog/bodies/starResolvePx';
import { unpackPick } from '../../../../../src/data/selectionEncoding';
import { makeSlab } from '../../../../fixtures/makeSlab';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { StarCatalogRuntime } from '../../../../../src/layers/starCatalog/@types/StarCatalogRuntime';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Slab } from '../../../../../src/@types/engine/frame/Slab';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { StarColumns } from '../../../../../src/layers/starCatalog/survey/@types/StarColumns';
import { catalogPickCodes } from '../../../../../src/utils/picking/catalogPickCodes';
import { STAR_CATALOG_SOURCE_ROWS } from '../../../../../src/layers/starCatalog/sources/starCatalogSourceRows';
import { testPickCode } from '../../../../support/testPickCode';

const drawStarMock = vi.hoisted(() => vi.fn());
vi.mock('../../../../../src/layers/starCatalog/resolvedStars/render/draw/drawStar', () => ({
  drawStar: drawStarMock,
}));
const STAR_RECORD = { starRenderer: {} } as never;
vi.mock('../../../../../src/services/gpu/renderers/bodies/render/draw/drawBodyPickSphere', () => ({
  drawBodyPickSphere: (
    pass: unknown,
    r: { drawSphere(p: unknown, a: unknown): void },
    args: unknown,
  ) => r.drawSphere(pass, args),
}));

/** Codes from 40 up: a stamp that packs the catalog value instead fails. */
const PICK_CODES = catalogPickCodes(STAR_CATALOG_SOURCE_ROWS, testPickCode('starCatalog'));

// The star entry's handed value with every catalog fully faded in.
const ALL_ON = { famousStar: 1, gaiaStars: 1, sStar: 1, sun: 1 } as const;

const GRID: StarOctreeGrid = { mortonBitsPerAxis: 9, cellEdgePc: 1.0, gridOrigin: [0, 0, 0] };
const FOV = Math.PI / 3;
const VIEWPORT_H = 720;

/** Ascending-Morton sort — buildStarOctree's precondition. */
function sorted(stars: OctreeLeafStar[]): OctreeLeafStar[] {
  return [...stars].sort((a, b) => a.mortonIndex - b.mortonIndex);
}

/**
 * A single leaf cell holding three stars at distinct in-cell offsets, so the
 * middle one (record index 1) is an unambiguous nearest when the camera parks by
 * it — the neighbours (records 0 and 2, ~0.4 pc away) are far outside the
 * AU-scale resolve radius, so only record 1 is ever in range. Built through the
 * real octree + encode/decode path so the reconstruction matches the runtime.
 */
async function threeStarCatalog(): Promise<Octree<StarColumns>> {
  const stars: OctreeLeafStar[] = [
    { mortonIndex: 0, offset: [100, 100, 100], absMag: 5, bpRp: 0.3 },
    { mortonIndex: 0, offset: [500, 500, 500], absMag: 4, bpRp: 0.65 },
    { mortonIndex: 0, offset: [900, 900, 900], absMag: 3, bpRp: 0.9 },
  ];
  const octree = buildStarOctree(sorted(stars), GRID);
  return starOctreeFromSkst(await decodeSkstCatalog(await encodeSkstCatalog(octree)));
}

/** Distance (Mpc) at which a solar-radius sphere subtends `px` — the gate inversion. */
function distForPx(px: number): number {
  const diameterKpc = (SOLAR_RADIUS_KM * 2 * SCALE_UNITS.KM_TO_MPC) / SCALE_UNITS.KPC_TO_MPC;
  const pxPerRad = VIEWPORT_H / (2 * Math.tan(FOV / 2));
  return (diameterKpc * pxPerRad) / (px * 1000);
}

const ON_MPC = distForPx(STAR_RESOLVE_PX); // sphere subtends exactly 4 px here
const OFF_MPC = distForPx(0.8 * STAR_RESOLVE_PX); // subtends 3.2 px — farther than ON

/** A camera `distMpc` along +x from a star position. */
function camAt(starPos: Readonly<Vec3>, distMpc: number): Vec3 {
  return [starPos[0] + distMpc, starPos[1], starPos[2]];
}

const NO_CHUNKS: OctreeResidency<StarColumns> = residencyOf();

function makeCtx(camPos: Vec3): FrameView {
  return fake<FrameView>({
    drawCamPos: camPos,
    canvasSize: { width: 1280, height: VIEWPORT_H },
    drawPxPerRad: VIEWPORT_H / (2 * Math.tan(FOV / 2)),
  });
}

/**
 * The Layer's runtime exposing the two handles the layer touches: the catalog
 * renderer (`loadedCatalogs` — the presence-query seam) and the sphere
 * renderer (`draw`).
 */
function makeRuntime(
  catalog: Octree<StarColumns> | null,
  overrides: Record<string, unknown> = {},
): StarCatalogRuntime {
  return {
    surveys: new Map(catalog === null ? [] : [['gaiaStars', { octree: catalog }]]),
    chunkStreams: new Map(),
    starRenderer: { draw: vi.fn() },
    pickCodes: PICK_CODES,
    ...overrides,
  } as unknown as StarCatalogRuntime;
}

/**
 * Engine state exposing the core `bodyPickRenderer` handle. NO
 * `selectionRows` — the layer must not read them.
 */
function makeState(overrides: Record<string, unknown> = {}): EngineState {
  return {
    gpu: { bodyPickRenderer: { drawSphere: vi.fn() }, ...overrides },
  } as unknown as EngineState;
}

const PASS_STUB = {} as unknown as GPURenderPassEncoder;

/** A NEAR0 view whose f64 `slab.vp` differs from the f32 `vp` (the compose seam). */
function makeNear0View(camPos: Vec3): SlabView {
  const slab: Slab = makeSlab();
  return {
    slab,
    vp: new Float32Array(16),
    camPos,
    viewportPx: [1280, VIEWPORT_H],
    window: { originPx: [0, 0], sizePx: [1280, VIEWPORT_H] },
  };
}

// A v1 catalog has no chunks: its pool index is its ordinal.
vi.mock('../../../../../src/layers/starCatalog/survey/utils/starPoolRecordIndex', () => ({
  starPoolRecordIndex: (_renderer: unknown, _source: unknown, ordinal: number) => ordinal,
}));
vi.mock('../../../../../src/layers/starCatalog/survey/utils/snapshotStarPickSlots', () => ({
  snapshotStarPickSlots: () => {},
}));

describe('fieldStarSpherePass.enabled', () => {
  it('is present for a nearby star with NO selection at all — the core un-braid', async () => {
    const cat = await threeStarCatalog();
    const pass = fieldStarSpherePass(makeRuntime(cat));
    const starPos = resolveStarRecord(cat, NO_CHUNKS, 1)!.positionMpc;
    // Camera well within the ON distance; state carries no selectionRows.
    const cam = camAt(starPos, ON_MPC * 0.5);
    expect(
      pass.enabled({
        state: makeState(),
        ctx: makeCtx(cam),
        view: makeNear0View(cam),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(true);
  });

  it('honours the hysteresis band: present stays present, absent stays absent', async () => {
    const bandDist = (ON_MPC + OFF_MPC) / 2; // between the ON and OFF thresholds

    // Sub-case A — was PRESENT (a prior close frame adopted the star): a band
    // frame keeps it. Fresh catalog so the WeakMap starts empty.
    const catA = await threeStarCatalog();
    const passA = fieldStarSpherePass(makeRuntime(catA));
    const posA = resolveStarRecord(catA, NO_CHUNKS, 1)!.positionMpc;
    const camAOn = camAt(posA, ON_MPC * 0.5);
    expect(
      passA.enabled({
        state: makeState(),
        ctx: makeCtx(camAOn),
        view: makeNear0View(camAOn),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(true);
    const camABand = camAt(posA, bandDist);
    expect(
      passA.enabled({
        state: makeState(),
        ctx: makeCtx(camABand),
        view: makeNear0View(camABand),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(true);

    // Sub-case B — was ABSENT (camera only ever saw the band): stays absent. A
    // separate catalog keeps its WeakMap entry independent of sub-case A.
    const catB = await threeStarCatalog();
    const passB = fieldStarSpherePass(makeRuntime(catB));
    const posB = resolveStarRecord(catB, NO_CHUNKS, 1)!.positionMpc;
    const camBBand = camAt(posB, bandDist);
    expect(
      passB.enabled({
        state: makeState(),
        ctx: makeCtx(camBBand),
        view: makeNear0View(camBBand),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('is absent (and clears its stored state) once the camera recedes past OFF', async () => {
    const cat = await threeStarCatalog();
    const pass = fieldStarSpherePass(makeRuntime(cat));
    const starPos = resolveStarRecord(cat, NO_CHUNKS, 1)!.positionMpc;
    // Adopt it up close, then pull well past OFF — the star drops.
    const camOn = camAt(starPos, ON_MPC * 0.5);
    expect(
      pass.enabled({
        state: makeState(),
        ctx: makeCtx(camOn),
        view: makeNear0View(camOn),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(true);
    const camOff = camAt(starPos, OFF_MPC * 4);
    expect(
      pass.enabled({
        state: makeState(),
        ctx: makeCtx(camOff),
        view: makeNear0View(camOff),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(false);
    // Cleared, not merely hidden: back in the band it stays absent (the prior
    // presence did not survive the recede).
    const bandDist = (ON_MPC + OFF_MPC) / 2;
    const camBand = camAt(starPos, bandDist);
    expect(
      pass.enabled({
        state: makeState(),
        ctx: makeCtx(camBand),
        view: makeNear0View(camBand),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('is absent while the catalog is not loaded (pre-bootstrap)', () => {
    const pass = fieldStarSpherePass(makeRuntime(null));
    expect(
      pass.enabled({
        state: makeState(),
        ctx: makeCtx([0, 0, 0]),
        view: makeNear0View([0, 0, 0]),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it("the field-star sphere is off while its catalog's value is 0", async () => {
    const cat = await threeStarCatalog();
    const pass = fieldStarSpherePass(makeRuntime(cat));
    const cam = camAt(resolveStarRecord(cat, NO_CHUNKS, 1)!.positionMpc, ON_MPC * 0.5);
    const enabledAt = (gaiaStars: number) =>
      pass.enabled({
        state: makeState(),
        ctx: makeCtx(cam),
        view: makeNear0View(cam),
        fade: { ...ALL_ON, gaiaStars },
        sampledDepth: null,
      });
    expect(enabledAt(0)).toBe(false);
    expect(enabledAt(0.5)).toBe(true);
  });
});

describe('fieldStarSpherePass.draw', () => {
  it('draws the resolved present star (populated by enabled, read here)', async () => {
    const cat = await threeStarCatalog();
    const starPos = resolveStarRecord(cat, NO_CHUNKS, 1)!.positionMpc;
    const cam = camAt(starPos, ON_MPC * 0.5);
    const drawSpy = drawStarMock;
    drawSpy.mockClear();
    const pass = fieldStarSpherePass(makeRuntime(cat, { starRenderer: { draw: drawSpy } }));
    const state = makeState();

    // enabled runs first (the executor's contract) → stores the present star.
    expect(
      pass.enabled({
        state,
        ctx: makeCtx(cam),
        view: makeNear0View(cam),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(true);
    pass.draw!({
      pass: PASS_STUB,
      view: makeNear0View(cam),
      ctx: makeCtx(cam),
      state,
      renderers: STAR_RECORD,
      fade: ALL_ON,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawSpy).toHaveBeenCalledTimes(1);
  });

  it("a sphere draws with its catalog's handed value", async () => {
    const cat = await threeStarCatalog();
    const cam = camAt(resolveStarRecord(cat, NO_CHUNKS, 1)!.positionMpc, ON_MPC * 0.5);
    const drawSpy = drawStarMock;
    drawSpy.mockClear();
    const pass = fieldStarSpherePass(makeRuntime(cat, { starRenderer: { draw: drawSpy } }));
    const state = makeState();
    const fade = { ...ALL_ON, gaiaStars: 0.5 };

    expect(
      pass.enabled({
        state,
        ctx: makeCtx(cam),
        view: makeNear0View(cam),
        fade,
        sampledDepth: null,
      }),
    ).toBe(true);
    pass.draw!({
      pass: PASS_STUB,
      view: makeNear0View(cam),
      ctx: makeCtx(cam),
      state,
      renderers: STAR_RECORD,
      fade,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawSpy.mock.calls[0]![4]).toBe(0.5);
  });
});

describe('fieldStarSpherePass.drawPick', () => {
  it('packs the PRESENT star’s Gaia record index — the id the point pick packs', async () => {
    const cat = await threeStarCatalog();
    const starPos = resolveStarRecord(cat, NO_CHUNKS, 1)!.positionMpc;
    const cam = camAt(starPos, ON_MPC * 0.5);

    let packedId = -1;
    const drawSphere = vi.fn((_pass: GPURenderPassEncoder, args: { packedId: number }) => {
      packedId = args.packedId;
    });
    const pass = fieldStarSpherePass(makeRuntime(cat));
    const state = makeState({ bodyPickRenderer: { drawSphere } });

    expect(
      pass.enabled({
        state,
        ctx: makeCtx(cam),
        view: makeNear0View(cam),
        fade: ALL_ON,
        sampledDepth: null,
      }),
    ).toBe(true);
    pass.drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(cam),
      ctx: makeCtx(cam),
      state,
      renderers: { picks: state.gpu.bodyPickRenderer } as never,
      fade: ALL_ON,
    });

    expect(drawSphere).toHaveBeenCalledTimes(1);
    // The nearest resolvable record is the middle star, index 1.
    const decoded = unpackPick(packedId)!;
    expect(decoded.sourceCode).toBe(PICK_CODES.pickCodeOf('gaiaStars'));
    expect(decoded.localIdx).toBe(1);
  });
});
